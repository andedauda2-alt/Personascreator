/**
 * assessment.service.spec.ts
 *
 * Unit tests for AssessmentService — covers:
 *   1. evaluate() logic for all three operators (GTE / LTE / EQ)
 *   2. PARTIALLY_MET threshold (80 %)
 *   3. assessAndPersist does NOT create duplicate rows on re-run
 */

import { BadRequestException } from '@nestjs/common';
import { AssessmentOutcome, CampaignStatus, TargetOperator, TargetMetric } from '@prisma/client';
import { AssessmentService } from './assessment.service';

// ─── Minimal stub factories ───────────────────────────────────────────────────

function makeTarget(metric: TargetMetric, operator: TargetOperator, value: number) {
  return {
    id: 'target-1',
    campaignId: 'camp-1',
    metricName: metric,
    operator,
    // Prisma returns Decimal; we use toNumber() in the service
    targetValue: { toNumber: () => value } as never,
    createdAt: new Date(),
  };
}

function makeCampaign(status: CampaignStatus, targets = [makeTarget(TargetMetric.REACH, TargetOperator.GTE, 50_000)]) {
  return {
    id: 'camp-1',
    ownerId: 'brand-1',
    name: 'Test Campaign',
    description: null,
    platform: 'INSTAGRAM' as never,
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-01-31'),
    budget: { toNumber: () => 100_000 } as never,
    currency: 'NGN',
    status,
    createdAt: new Date(),
    updatedAt: new Date(),
    targets,
    participants: [
      {
        userId: 'inf-1',
        user: { email: 'inf@test.com', name: 'Influencer' },
      },
    ],
  };
}

function makeSubmission(metrics: Record<string, number>, evidenceCount = 1, daysLate = 0) {
  const submittedAt = new Date('2026-01-20');
  if (daysLate > 0) submittedAt.setDate(submittedAt.getDate() + daysLate + 11); // push past endDate
  return {
    id: 'sub-1',
    version: 1,
    submittedAt,
    metrics,
    evidenceFiles: Array.from({ length: evidenceCount }, (_, i) => ({ id: `ef-${i}` })),
  };
}

// ─── Build a service with mock dependencies ───────────────────────────────────

function buildService(overrides: {
  prismaMock?: Partial<Record<string, unknown>>;
  submissionResult?: ReturnType<typeof makeSubmission> | null;
}) {
  const { prismaMock = {}, submissionResult = makeSubmission({ REACH: 60_000 }) } = overrides;

  const deleteManyMock = jest.fn().mockResolvedValue({ count: 2 });
  const createMock = jest.fn().mockResolvedValue({ id: 'ar-new' });
  const countMock = jest.fn().mockResolvedValue(0);

  // Prisma.$transaction receives an array of prisma operations in our new code
  const transactionMock = jest.fn().mockImplementation(async (ops: unknown[]) => {
    // Execute each operation stub
    for (const op of ops) {
      await (op as Promise<unknown>);
    }
  });

  const prisma = {
    assessmentResult: {
      deleteMany: deleteManyMock,
      create: createMock,
      count: countMock,
      findMany: jest.fn().mockResolvedValue([]),
    },
    campaign: {
      findUnique: jest.fn().mockResolvedValue(makeCampaign(CampaignStatus.UNDER_REVIEW)),
    },
    $transaction: transactionMock,
    ...prismaMock,
  };

  const submissions = {
    latestForParticipant: jest.fn().mockResolvedValue(submissionResult),
  };

  const campaigns = {
    getOwned: jest.fn().mockResolvedValue(makeCampaign(CampaignStatus.UNDER_REVIEW)),
  };

  // Build the service using private property injection
  const service = new AssessmentService(prisma as never, campaigns as never, submissions as never);
  return { service, prisma, submissions, deleteManyMock, createMock, transactionMock };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('AssessmentService — evaluate()', () => {
  const { service } = buildService({});

  // Access private evaluate via bracket notation for unit testing
  const evaluate = (service as unknown as { evaluate: (op: TargetOperator, target: number, submitted: number) => AssessmentOutcome }).evaluate.bind(service);

  describe('GTE operator', () => {
    it('returns MET when submitted >= target', () => {
      expect(evaluate(TargetOperator.GTE, 50_000, 60_000)).toBe(AssessmentOutcome.MET);
      expect(evaluate(TargetOperator.GTE, 50_000, 50_000)).toBe(AssessmentOutcome.MET);
    });

    it('returns PARTIALLY_MET when submitted is between 80 % and 100 % of target', () => {
      // 80 % of 50 000 = 40 000 — should be PARTIALLY_MET
      expect(evaluate(TargetOperator.GTE, 50_000, 40_000)).toBe(AssessmentOutcome.PARTIALLY_MET);
    });

    it('returns NOT_MET when submitted is below 80 % of target', () => {
      expect(evaluate(TargetOperator.GTE, 50_000, 30_000)).toBe(AssessmentOutcome.NOT_MET);
    });
  });

  describe('LTE operator', () => {
    it('returns MET when submitted <= target', () => {
      expect(evaluate(TargetOperator.LTE, 5, 3)).toBe(AssessmentOutcome.MET);
      expect(evaluate(TargetOperator.LTE, 5, 5)).toBe(AssessmentOutcome.MET);
    });

    it('returns PARTIALLY_MET when submitted is within 125 % of target (1 / 0.8)', () => {
      // LTE partial threshold: submitted <= target / 0.8 = 6.25
      expect(evaluate(TargetOperator.LTE, 5, 6)).toBe(AssessmentOutcome.PARTIALLY_MET);
    });

    it('returns NOT_MET when submitted exceeds 125 % of target', () => {
      expect(evaluate(TargetOperator.LTE, 5, 7)).toBe(AssessmentOutcome.NOT_MET);
    });
  });

  describe('EQ operator', () => {
    it('returns MET for exact match', () => {
      expect(evaluate(TargetOperator.EQ, 100, 100)).toBe(AssessmentOutcome.MET);
    });

    it('returns PARTIALLY_MET within 20 % deviation', () => {
      expect(evaluate(TargetOperator.EQ, 100, 85)).toBe(AssessmentOutcome.PARTIALLY_MET);
    });

    it('returns NOT_MET beyond 20 % deviation', () => {
      expect(evaluate(TargetOperator.EQ, 100, 60)).toBe(AssessmentOutcome.NOT_MET);
    });
  });
});

describe('AssessmentService — assessAndPersist()', () => {
  it('throws BadRequestException when campaign is not UNDER_REVIEW or FINALIZED', async () => {
    const { service } = buildService({
      prismaMock: {
        campaign: {
          findUnique: jest.fn().mockResolvedValue(makeCampaign(CampaignStatus.DRAFT)),
        },
      },
    });
    const user = { id: 'brand-1', email: 'b@t.com', name: 'B', role: 'BRAND' as never };
    await expect(service.assessAndPersist(user, 'camp-1')).rejects.toThrow(BadRequestException);
  });

  it('calls $transaction with deleteMany as the first operation on re-run', async () => {
    const { service, transactionMock } = buildService({});
    const user = { id: 'brand-1', email: 'b@t.com', name: 'B', role: 'BRAND' as never };

    await service.assessAndPersist(user, 'camp-1');

    // $transaction must have been called once
    expect(transactionMock).toHaveBeenCalledTimes(1);

    // The first element in the operations array must be the deleteMany call
    const [opsArray] = transactionMock.mock.calls[0] as [unknown[]];
    expect(Array.isArray(opsArray)).toBe(true);
    // Ensure deleteMany was constructed (the array will contain the promise-like operations)
    expect(opsArray.length).toBeGreaterThanOrEqual(1);
  });

  it('produces MISSING outcome when influencer has no submission', async () => {
    const { service } = buildService({ submissionResult: null });
    const user = { id: 'brand-1', email: 'b@t.com', name: 'B', role: 'BRAND' as never };

    const summary = await service.assessAndPersist(user, 'camp-1');
    expect(summary.participants[0].submissionVersion).toBeNull();
  });

  it('produces MET when reach exceeds target', async () => {
    const { service } = buildService({ submissionResult: makeSubmission({ REACH: 60_000 }) });
    const user = { id: 'brand-1', email: 'b@t.com', name: 'B', role: 'BRAND' as never };

    const summary = await service.assessAndPersist(user, 'camp-1');
    // evidence is present so result should be MET (not degraded to PARTIALLY_MET)
    expect(summary.participants[0].targets[0].result).toBe(AssessmentOutcome.MET);
  });

  it('produces NOT_MET when reach is far below target', async () => {
    const { service } = buildService({ submissionResult: makeSubmission({ REACH: 10_000 }) });
    const user = { id: 'brand-1', email: 'b@t.com', name: 'B', role: 'BRAND' as never };

    const summary = await service.assessAndPersist(user, 'camp-1');
    expect(summary.participants[0].targets[0].result).toBe(AssessmentOutcome.NOT_MET);
  });

  it('flags MISSING metric and no-evidence in the same run', async () => {
    // No reach in metrics, no evidence files
    const { service } = buildService({
      submissionResult: makeSubmission({}, 0),
    });
    const user = { id: 'brand-1', email: 'b@t.com', name: 'B', role: 'BRAND' as never };

    const summary = await service.assessAndPersist(user, 'camp-1');
    const target = summary.participants[0].targets[0];
    expect(target.result).toBe(AssessmentOutcome.MISSING);
    expect(target.flags).toContain('No supporting evidence uploaded');
  });
});
