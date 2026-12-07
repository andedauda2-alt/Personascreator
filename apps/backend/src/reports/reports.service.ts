import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssessmentOutcome,
  CampaignStatus,
  ChainStatus,
  UserRole,
} from '@prisma/client';
import type { SafeUser } from '../auth/auth.service';
import { BlockchainService, canonicalize } from '../blockchain/blockchain.service';

const MAX_RETRIES = 12; // architecture.md §6: 5-min retries over 1 hour

/**
 * ReportsService — assembles the canonical campaign report, stores it,
 * computes its SHA-256 hash and (when configured) records the hash
 * on Sepolia. Chain recording is optional at runtime; failures leave
 * the report PENDING and a cron job retries.
 */
@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly blockchain: BlockchainService,
  ) {}

  /** Compile the canonical report document for a campaign. */
  private async compileReport(campaignId: string) {
    const campaign = await this.prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        targets: true,
        participants: { include: { user: { select: { id: true, name: true, email: true } } } },
        submissions: {
          orderBy: { submittedAt: 'asc' },
          include: {
            submitter: { select: { id: true, name: true, email: true } },
            evidenceFiles: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true, uploadedAt: true } },
            assessmentResults: { include: { target: true } },
          },
        },
        owner: { include: { brandProfile: true } },
      },
    });
    if (!campaign) throw new NotFoundException('Campaign not found');

    return {
      schema: 'personascreator.report/v1',
      campaign: {
        id: campaign.id,
        name: campaign.name,
        description: campaign.description,
        platform: campaign.platform,
        startDate: campaign.startDate.toISOString().slice(0, 10),
        endDate: campaign.endDate.toISOString().slice(0, 10),
        budget: campaign.budget.toString(),
        currency: campaign.currency,
        status: campaign.status,
        brand: {
          name: campaign.owner.brandProfile?.companyName ?? campaign.owner.name,
        },
      },
      targets: campaign.targets.map((t) => ({
        metricName: t.metricName,
        operator: t.operator,
        targetValue: t.targetValue.toString(),
      })),
      participants: campaign.participants.map((p) => ({
        userId: p.user.id,
        name: p.user.name,
        email: p.user.email,
        joinedAt: p.joinedAt.toISOString(),
      })),
      submissions: campaign.submissions.map((s) => ({
        id: s.id,
        influencer: s.submitter.email,
        version: s.version,
        postUrls: s.postUrls,
        metrics: s.metrics,
        notes: s.notes,
        submittedAt: s.submittedAt.toISOString(),
        evidence: s.evidenceFiles.map((f) => ({
          id: f.id,
          originalName: f.originalName,
          mimeType: f.mimeType,
          sizeBytes: f.sizeBytes,
        })),
        assessment: s.assessmentResults.map((a) => ({
          metricName: a.target.metricName,
          operator: a.target.operator,
          targetValue: a.target.targetValue.toString(),
          submittedValue: a.submittedValue != null ? a.submittedValue.toString() : null,
          result: a.result,
          flag: a.flag,
        })),
      })),
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * Finalize: brand owner marks the campaign ready. Requires
   * UNDER_REVIEW status, persists assessment-annotated submissions,
   * stores the report + hash, then attempts on-chain recording.
   */
  async finalize(user: SafeUser, campaignId: string) {
    const campaign = await this.prisma.campaign.findUnique({
      where: { id: campaignId },
    });
    if (!campaign || campaign.ownerId !== user.id) {
      throw new NotFoundException('Campaign not found');
    }
    if (campaign.status !== CampaignStatus.UNDER_REVIEW) {
      throw new BadRequestException(
        'Campaign must be UNDER_REVIEW before finalization (run assessment first)',
      );
    }

    const existing = await this.prisma.report.findUnique({ where: { campaignId } });
    if (existing) throw new BadRequestException('Campaign already finalized');

    const reportJson = await this.compileReport(campaignId);
    const reportHash = this.blockchain.computeReportHash(reportJson);

    const report = await this.prisma.$transaction(async (tx) => {
      await tx.campaign.update({
        where: { id: campaignId },
        data: { status: CampaignStatus.FINALIZED },
      });
      return tx.report.create({
        data: {
          campaignId,
          reportJson: reportJson as object,
          reportHash,
          finalizedAt: new Date(),
          chainStatus: ChainStatus.NOT_SUBMITTED,
        },
      });
    });

    // Attempt on-chain recording; failure leaves PENDING for the cron
    await this.attemptRecording(report.id).catch((err) =>
      this.logger.warn(`Initial chain recording failed: ${String(err)}`),
    );

    return this.get(user, report.id);
  }

  /** Try to record a report hash on-chain; update status accordingly. */
  private async attemptRecording(reportId: string): Promise<void> {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report || !report.reportHash) return;

    if (!this.blockchain.isConfigured) {
      await this.prisma.report.update({
        where: { id: reportId },
        data: { chainStatus: ChainStatus.PENDING },
      });
      this.logger.log('Blockchain not configured — report left PENDING.');
      return;
    }

    try {
      const { txHash, blockNumber } = await this.blockchain.recordOnChain(
        report.campaignId,
        report.reportHash,
      );
      await this.prisma.report.update({
        where: { id: reportId },
        data: { chainStatus: ChainStatus.CONFIRMED },
      });
      await this.prisma.blockchainRecord.create({
        data: {
          reportId,
          campaignId: report.campaignId,
          reportHash: report.reportHash,
          txHash,
          contractAddress: process.env.REPORT_REGISTRY_ADDRESS!,
          blockNumber: BigInt(blockNumber),
        },
      });
      this.logger.log(`Report ${reportId} recorded on-chain: ${txHash}`);
    } catch (err) {
      const retryCount = report.retryCount + 1;
      await this.prisma.report.update({
        where: { id: reportId },
        data: {
          chainStatus: retryCount >= MAX_RETRIES ? ChainStatus.FAILED : ChainStatus.PENDING,
          retryCount,
        },
      });
      this.logger.warn(`Chain recording attempt failed (${retryCount}/${MAX_RETRIES}): ${String(err)}`);
    }
  }

  /** Cron: retry PENDING reports every 5 minutes (max 12 retries). */
  @Cron('*/5 * * * *')
  async retryPending() {
    const pending = await this.prisma.report.findMany({
      where: { chainStatus: ChainStatus.PENDING, retryCount: { lt: MAX_RETRIES } },
      take: 10,
    });
    for (const report of pending) {
      await this.attemptRecording(report.id).catch((err) =>
        this.logger.error(`Retry failed for ${report.id}: ${String(err)}`),
      );
    }
  }

  /** Load a report and verify access: brand owner or campaign participant. */
  async get(user: SafeUser, reportId: string) {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: {
        campaign: {
          select: { ownerId: true, participants: { select: { userId: true } } },
        },
        blockchainRecord: true,
      },
    });
    if (!report) throw new NotFoundException('Report not found');

    const allowed =
      (user.role === UserRole.BRAND && report.campaign.ownerId === user.id) ||
      (user.role === UserRole.INFLUENCER &&
        report.campaign.participants.some((p) => p.userId === user.id));
    if (!allowed) throw new ForbiddenException('You do not have access to this report');

    return {
      id: report.id,
      campaignId: report.campaignId,
      reportJson: report.reportJson,
      reportHash: report.reportHash,
      finalizedAt: report.finalizedAt,
      chainStatus: report.chainStatus,
      retryCount: report.retryCount,
      txHash: report.blockchainRecord?.txHash ?? null,
      blockNumber: report.blockchainRecord?.blockNumber?.toString() ?? null,
      contractAddress: report.blockchainRecord?.contractAddress ?? process.env.REPORT_REGISTRY_ADDRESS ?? null,
    };
  }

  /** Find the report for a campaign (same access rules). */
  async getByCampaign(user: SafeUser, campaignId: string) {
    const report = await this.prisma.report.findUnique({ where: { campaignId } });
    if (!report) throw new NotFoundException('No finalized report for this campaign');
    return this.get(user, report.id);
  }

  /** Recompute the hash of a submitted report document. */
  hashOf(reportJson: unknown): string {
    return this.blockchain.computeReportHash(reportJson);
  }

  canonicalStringOf(reportJson: unknown): string {
    return canonicalize(reportJson);
  }

  /** DB lookup used by verification when the chain has no record. */
  async findHashByCampaignId(campaignId: string): Promise<string | null> {
    const report = await this.prisma.report.findUnique({
      where: { campaignId },
      select: { reportHash: true },
    });
    return report?.reportHash ?? null;
  }
}
