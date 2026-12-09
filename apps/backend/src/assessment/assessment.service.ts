import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssessmentOutcome,
  Campaign,
  CampaignStatus,
  PerformanceTarget,
  TargetOperator,
  TargetMetric,
} from '@prisma/client';
import type { SafeUser } from '../auth/auth.service';
import { CampaignsService } from '../campaigns/campaigns.service';
import { SubmissionsService } from '../submissions/submissions.service';

/** At or above 80% of the required target counts as PARTIALLY_MET. */
const PARTIAL_THRESHOLD = 0.8;

type CampaignWithDeps = Campaign & {
  targets: PerformanceTarget[];
  participants: { userId: string; user: { email: string; name: string } }[];
};

type TargetAssessment = {
  metricName: TargetMetric;
  operator: TargetOperator;
  targetValue: number;
  submittedValue: number | null;
  result: AssessmentOutcome;
  flags: string[];
};

type ParticipantAssessment = {
  influencerEmail: string;
  influencerName: string;
  submissionVersion: number | null;
  hasEvidence: boolean;
  inWindow: boolean;
  targets: TargetAssessment[];
};

export type AssessmentSummary = {
  campaignId: string;
  campaignStatus: string;
  assessedAt: string;
  participants: ParticipantAssessment[];
};

/**
 * AssessmentService — compares submitted metric values against the
 * campaign's performance targets and writes AssessmentResult rows.
 *
 * Per spec.md §5.4 the platform does not independently verify figures;
 * assessment uses submitted values and flags discrepancies for the
 * brand reviewer.
 */
@Injectable()
export class AssessmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly campaigns: CampaignsService,
    private readonly submissions: SubmissionsService,
  ) {}

  private async loadOwnedCampaign(user: SafeUser, campaignId: string): Promise<CampaignWithDeps> {
    const campaign = await this.prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        targets: true,
        participants: { include: { user: { select: { email: true, name: true } } } },
      },
    });
    if (!campaign || campaign.ownerId !== user.id) {
      throw new NotFoundException('Campaign not found');
    }
    return campaign;
  }

  /**
   * Compute (and persist) the assessment for every participant's
   * latest submission. Allowed while the campaign is UNDER_REVIEW
   * (the normal trigger) or FINALIZED (re-run for viewing).
   */
  async assessAndPersist(user: SafeUser, campaignId: string): Promise<AssessmentSummary> {
    const campaign = await this.loadOwnedCampaign(user, campaignId);
    if (
      campaign.status !== CampaignStatus.UNDER_REVIEW &&
      campaign.status !== CampaignStatus.FINALIZED
    ) {
      throw new BadRequestException(
        'Assessment runs when the campaign is UNDER_REVIEW (move it there first)',
      );
    }

    const summary = await this.compute(campaign);
    await this.persist(campaign);
    return summary;
  }

  /** Compute the summary without writing anything. */
  private async compute(campaign: CampaignWithDeps): Promise<AssessmentSummary> {
    const participants: ParticipantAssessment[] = [];

    for (const participant of campaign.participants) {
      const submission = await this.submissions.latestForParticipant(
        campaign.id,
        participant.userId,
      );
      const metrics = (submission?.metrics ?? {}) as Record<string, number>;
      const hasEvidence = (submission?.evidenceFiles.length ?? 0) > 0;
      const inWindow = !submission || submission.submittedAt <= campaign.endDate;

      const targets: TargetAssessment[] = campaign.targets.map((t) => {
        const submittedRaw = metrics[t.metricName];
        const submitted = submittedRaw != null ? Number(submittedRaw) : null;
        const flags: string[] = [];

        let result: AssessmentOutcome;
        if (submission == null) {
          result = AssessmentOutcome.MISSING;
          flags.push('No submission received');
        } else if (submitted == null) {
          result = AssessmentOutcome.MISSING;
          flags.push(`No value submitted for ${t.metricName}`);
        } else {
          result = this.evaluate(t.operator, t.targetValue.toNumber(), submitted);
          if (result === AssessmentOutcome.PARTIALLY_MET) {
            flags.push(
              `${t.metricName} below target (${submitted} vs ${t.targetValue})`,
            );
          }
        }

        if (submission != null && !hasEvidence && result === AssessmentOutcome.MET) {
          result = AssessmentOutcome.PARTIALLY_MET;
        }
        if (submission != null && !hasEvidence) {
          flags.push('No supporting evidence uploaded');
        }
        if (!inWindow) {
          flags.push('Submitted after the campaign window closed');
        }

        return {
          metricName: t.metricName,
          operator: t.operator,
          targetValue: t.targetValue.toNumber(),
          submittedValue: submitted,
          result,
          flags,
        };
      });

      participants.push({
        influencerEmail: participant.user.email,
        influencerName: participant.user.name,
        submissionVersion: submission?.version ?? null,
        hasEvidence,
        inWindow,
        targets,
      });
    }

    return {
      campaignId: campaign.id,
      campaignStatus: campaign.status,
      assessedAt: new Date().toISOString(),
      participants,
    };
  }

  /**
   * Replace any previous assessment rows for this campaign atomically.
   * Uses a transaction to delete all existing rows and re-insert fresh
   * ones in one operation — a failed insert leaves no partial state.
   */
  private async persist(campaign: CampaignWithDeps) {
    // Collect the new rows first (outside the transaction — no DB writes yet)
    type NewRow = Parameters<typeof this.prisma.assessmentResult.create>[0]['data'];
    const rows: NewRow[] = [];

    for (const participant of campaign.participants) {
      const submission = await this.submissions.latestForParticipant(
        campaign.id,
        participant.userId,
      );
      if (!submission) continue;

      const metrics = (submission.metrics ?? {}) as Record<string, number>;
      const hasEvidence = submission.evidenceFiles.length > 0;
      const inWindow = submission.submittedAt <= campaign.endDate;

      for (const target of campaign.targets) {
        const submittedRaw = metrics[target.metricName];
        const submitted = submittedRaw != null ? Number(submittedRaw) : null;

        let result: AssessmentOutcome = AssessmentOutcome.MISSING;
        if (submitted != null) {
          result = this.evaluate(target.operator, target.targetValue.toNumber(), submitted);
          if (!hasEvidence && result === AssessmentOutcome.MET) {
            result = AssessmentOutcome.PARTIALLY_MET;
          }
        }

        const flags: string[] = [];
        if (submitted == null) flags.push(`No value submitted for ${target.metricName}`);
        if (!hasEvidence) flags.push('No supporting evidence uploaded');
        if (!inWindow) flags.push('Submitted after the campaign window closed');
        if (result === AssessmentOutcome.PARTIALLY_MET && submitted != null) {
          flags.push(`${target.metricName} below target`);
        }

        rows.push({
          campaignId: campaign.id,
          submissionId: submission.id,
          targetId: target.id,
          result,
          submittedValue: submitted,
          flag: flags.length > 0 ? flags.join('; ') : null,
        });
      }
    }

    // Atomic replace: delete old rows + insert new rows in one transaction
    await this.prisma.$transaction([
      this.prisma.assessmentResult.deleteMany({ where: { campaignId: campaign.id } }),
      ...rows.map((data) => this.prisma.assessmentResult.create({ data })),
    ]);
  }

  /** Stored assessment rows for the campaign (brand owner only). */
  async getStored(user: SafeUser, campaignId: string) {
    await this.campaigns.getOwned(user, campaignId);
    const rows = await this.prisma.assessmentResult.findMany({
      where: { campaignId },
      include: {
        target: { select: { metricName: true, operator: true, targetValue: true } },
        submission: {
          select: {
            submitter: { select: { email: true, name: true } },
            version: true,
            submittedAt: true,
          },
        },
      },
      orderBy: { assessedAt: 'desc' },
    });
    return {
      campaignId,
      results: rows.map((r) => ({
        id: r.id,
        submissionId: r.submissionId,
        influencerName: r.submission.submitter.name,
        influencerEmail: r.submission.submitter.email,
        submissionVersion: r.submission.version,
        metricName: r.target.metricName,
        operator: r.target.operator,
        targetValue: r.target.targetValue,
        submittedValue: r.submittedValue,
        result: r.result,
        flag: r.flag,
        assessedAt: r.assessedAt,
      })),
    };
  }

  private evaluate(
    operator: TargetOperator,
    target: number,
    submitted: number,
  ): AssessmentOutcome {
    switch (operator) {
      case TargetOperator.GTE:
        if (submitted >= target) return AssessmentOutcome.MET;
        if (submitted >= target * PARTIAL_THRESHOLD) return AssessmentOutcome.PARTIALLY_MET;
        return AssessmentOutcome.NOT_MET;
      case TargetOperator.LTE:
        if (submitted <= target) return AssessmentOutcome.MET;
        if (submitted <= target / PARTIAL_THRESHOLD) return AssessmentOutcome.PARTIALLY_MET;
        return AssessmentOutcome.NOT_MET;
      case TargetOperator.EQ:
        if (submitted === target) return AssessmentOutcome.MET;
        if (Math.abs(submitted - target) <= Math.abs(target) * (1 - PARTIAL_THRESHOLD)) {
          return AssessmentOutcome.PARTIALLY_MET;
        }
        return AssessmentOutcome.NOT_MET;
    }
  }
}
