import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CampaignStatus, UserRole } from '@prisma/client';
import type { SafeUser } from '../auth/auth.service';
import { CreateSubmissionDto } from './dto/create-submission.dto';

/**
 * SubmissionsService
 * Create (influencer, immutable, versioned) and read submissions:
 *  - INFLUENCER: their own submissions (with assessment outcomes)
 *  - BRAND:      submissions across their owned campaigns
 */
@Injectable()
export class SubmissionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a submission. Only an influencer who is a campaign
   * participant can submit, and only while the campaign is ACTIVE.
   * Submissions are immutable; each new one is version N+1.
   */
  async create(user: SafeUser, dto: CreateSubmissionDto) {
    if (user.role !== UserRole.INFLUENCER) {
      throw new ForbiddenException('Only influencers can submit evidence');
    }
    const campaign = await this.prisma.campaign.findUnique({
      where: { id: dto.campaignId },
    });
    if (!campaign) throw new NotFoundException('Campaign not found');
    if (campaign.status !== CampaignStatus.ACTIVE) {
      throw new BadRequestException('Submissions are only accepted while the campaign is ACTIVE');
    }
    const participant = await this.prisma.campaignParticipant.findUnique({
      where: { unique_participant_per_campaign: { campaignId: campaign.id, userId: user.id } },
    });
    if (!participant) {
      throw new ForbiddenException('You are not a participant in this campaign');
    }

    const metrics: Record<string, number> = {};
    for (const m of dto.metrics) {
      metrics[m.metricName] = m.value;
    }

    const last = await this.prisma.submission.findFirst({
      where: { campaignId: campaign.id, submitterId: user.id },
      orderBy: { version: 'desc' },
      select: { version: true },
    });

    const submission = await this.prisma.submission.create({
      data: {
        campaignId: campaign.id,
        submitterId: user.id,
        postUrls: dto.postUrls,
        metrics,
        version: (last?.version ?? 0) + 1,
        notes: dto.notes?.trim() ?? null,
      },
      include: {
        campaign: { select: { id: true, name: true } },
        evidenceFiles: { select: { id: true } },
      },
    });

    return {
      id: submission.id,
      campaignId: submission.campaignId,
      campaignName: submission.campaign.name,
      version: submission.version,
      postUrls: submission.postUrls,
      metrics: submission.metrics,
      notes: submission.notes,
      submittedAt: submission.submittedAt,
      evidenceFiles: submission.evidenceFiles.map((f) => f.id),
    };
  }

  /**
   * Load a submission and verify access: brand campaign owner or the
   * influencer who submitted it.
   */
  private async getAccessible(user: SafeUser, id: string) {
    const submission = await this.prisma.submission.findUnique({
      where: { id },
      include: {
        campaign: { select: { id: true, name: true, ownerId: true, startDate: true, endDate: true } },
        submitter: { select: { id: true, name: true, email: true } },
        evidenceFiles: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true, uploadedAt: true } },
        assessmentResults: true,
      },
    });
    if (!submission) throw new NotFoundException('Submission not found');

    const allowed =
      (user.role === UserRole.BRAND && submission.campaign.ownerId === user.id) ||
      (user.role === UserRole.INFLUENCER && submission.submitter.id === user.id);
    if (!allowed) {
      throw new ForbiddenException('You do not have access to this submission');
    }
    return submission;
  }

  async get(user: SafeUser, id: string) {
    const s = await this.getAccessible(user, id);
    return {
      id: s.id,
      campaignId: s.campaignId,
      campaignName: s.campaign.name,
      campaignWindow: { start: s.campaign.startDate, end: s.campaign.endDate },
      influencer: s.submitter,
      version: s.version,
      postUrls: s.postUrls,
      metrics: s.metrics,
      notes: s.notes,
      submittedAt: s.submittedAt,
      evidenceFiles: s.evidenceFiles,
      assessmentResults: s.assessmentResults,
    };
  }

  /** Latest submission of this influencer for a campaign (for assessment). */
  async latestForParticipant(campaignId: string, submitterId: string) {
    return this.prisma.submission.findFirst({
      where: { campaignId, submitterId },
      orderBy: { version: 'desc' },
      include: { evidenceFiles: { select: { id: true } } },
    });
  }

  async listForUser(user: SafeUser, campaignId?: string, page = 1, limit = 20) {
    const take = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const skip = (Math.max(Number(page) || 1, 1) - 1) * take;
    const filter = campaignId ? { campaignId } : {};

    if (user.role === UserRole.INFLUENCER) {
      const [submissions, total] = await this.prisma.$transaction([
        this.prisma.submission.findMany({
          where: { submitterId: user.id, ...filter },
          orderBy: { submittedAt: 'desc' },
          skip,
          take,
          include: {
            campaign: {
              include: {
                owner: {
                  select: {
                    name: true,
                    brandProfile: { select: { companyName: true } },
                  },
                },
              },
            },
            evidenceFiles: { select: { id: true } },
            assessmentResults: { select: { result: true } },
          },
        }),
        this.prisma.submission.count({ where: { submitterId: user.id, ...filter } }),
      ]);
      return {
        submissions: submissions.map((s) => this.mapSubmission(s)),
        total,
        page: Math.max(Number(page) || 1, 1),
        limit: take,
      };
    }

    // Brand: submissions on their owned campaigns
    const [submissions, total] = await this.prisma.$transaction([
      this.prisma.submission.findMany({
        where: { campaign: { ownerId: user.id }, ...filter },
        orderBy: { submittedAt: 'desc' },
        skip,
        take,
        include: {
          submitter: { include: { influencerProfile: true } },
          campaign: { select: { id: true, name: true, platform: true, status: true } },
          evidenceFiles: { select: { id: true } },
          assessmentResults: { select: { result: true } },
        },
      }),
      this.prisma.submission.count({ where: { campaign: { ownerId: user.id }, ...filter } }),
    ]);

    return {
      submissions: submissions.map((s) => ({
        ...this.mapSubmission(s),
        platform: s.campaign.platform,
        influencerName: s.submitter.name,
        influencerHandle: s.submitter.influencerProfile?.handle ?? null,
      })),
      total,
      page: Math.max(Number(page) || 1, 1),
      limit: take,
    };
  }

  private mapSubmission(s: {
    id: string;
    postUrls: string[];
    metrics: unknown;
    version: number;
    notes: string | null;
    submittedAt: Date;
    campaign: {
      id: string;
      name: string;
      owner?: { name: string; brandProfile: { companyName: string } | null };
    };
    evidenceFiles: { id: string }[];
    assessmentResults: { result: string }[];
  }) {
    const metrics = (s.metrics ?? {}) as Record<string, number>;
    const results = s.assessmentResults.map((a) => a.result);
    const overall: string =
      results.length === 0
        ? 'PENDING'
        : results.every((r) => r === 'MET')
          ? 'MET'
          : results.includes('NOT_MET')
            ? 'NOT_MET'
            : results.includes('MISSING')
              ? 'MISSING'
              : 'PENDING';
    return {
      id: s.id,
      version: s.version,
      postUrls: s.postUrls,
      metrics,
      notes: s.notes,
      submittedAt: s.submittedAt,
      evidenceFiles: s.evidenceFiles.length,
      assessment: overall,
      campaignName: s.campaign.name,
      campaignId: s.campaign.id,
      brand: s.campaign.owner?.brandProfile?.companyName ?? s.campaign.owner?.name ?? null,
    };
  }
}
