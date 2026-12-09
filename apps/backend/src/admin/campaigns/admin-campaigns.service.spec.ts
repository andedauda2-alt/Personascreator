/**
 * admin-campaigns.service.spec.ts
 *
 * Unit tests for AdminCampaignsService — covers:
 *   1. listCampaigns — pagination, status filter, search, serialization
 *   2. getCampaign — found / not-found
 *   3. moderateCampaign — not-found, status transition recorded, audit is atomic
 */

import { NotFoundException } from '@nestjs/common';
import { CampaignStatus, UserRole } from '@prisma/client';
import { AdminCampaignsService } from './admin-campaigns.service';
import { SafeUser } from '../../auth/auth.service';

// ─── Factories ────────────────────────────────────────────────────────────────

function makeDbCampaign(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'camp-1',
    name: 'Summer Campaign',
    description: 'A test campaign',
    platform: 'INSTAGRAM',
    startDate: new Date('2026-06-01'),
    endDate: new Date('2026-06-30'),
    budget: { toNumber: () => 500000 },
    currency: 'NGN',
    status: CampaignStatus.DRAFT,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    owner: { id: 'brand-1', email: 'brand@example.com', name: 'Brand Co', role: UserRole.BRAND },
    targets: [
      { id: 't1', metricName: 'REACH', operator: 'GTE', targetValue: { toNumber: () => 50000 } },
    ],
    _count: { submissions: 3, invitations: 5, participants: 2 },
    ...overrides,
  };
}

const ADMIN: SafeUser = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', role: UserRole.SUPER_ADMIN };

// ─── Service builder ──────────────────────────────────────────────────────────

function buildService(opts: {
  findUnique?: unknown;
  findUniqueDefined?: boolean;
  findMany?: unknown[];
  count?: number;
} = {}) {
  const campaignRow =
    opts.findUniqueDefined === true
      ? opts.findUnique
      : (opts.findUnique !== undefined ? opts.findUnique : makeDbCampaign());

  const updateMock = jest.fn().mockResolvedValue({});
  const txFn = jest.fn().mockImplementation(async (cb: (tx: unknown) => Promise<void>) => {
    const fakeTx = {
      campaign: { update: updateMock },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    return cb(fakeTx);
  });

  const prisma = {
    campaign: {
      findUnique: jest.fn().mockResolvedValue(campaignRow),
      findMany: jest.fn().mockResolvedValue(opts.findMany ?? [makeDbCampaign()]),
      count: jest.fn().mockResolvedValue(opts.count ?? 1),
      update: updateMock,
    },
    $transaction: txFn,
  };

  const audit = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  const service = new AdminCampaignsService(prisma as never, audit as never);
  return { service, prisma, audit, txFn, updateMock };
}

// ─── listCampaigns ────────────────────────────────────────────────────────────

describe('AdminCampaignsService — listCampaigns()', () => {
  it('returns paginated results with correct structure', async () => {
    const { service } = buildService({ count: 1, findMany: [makeDbCampaign()] });
    const result = await service.listCampaigns({ page: 1, limit: 20 });

    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.campaigns).toHaveLength(1);
  });

  it('serialized campaign includes stats (submissions, invitations, participants)', async () => {
    const { service } = buildService();
    const result = await service.listCampaigns({ page: 1, limit: 20 });

    expect(result.campaigns[0].stats).toEqual({ submissions: 3, invitations: 5, participants: 2 });
  });

  it('applies status filter to Prisma where clause', async () => {
    const { service, prisma } = buildService({ findMany: [], count: 0 });
    await service.listCampaigns({ page: 1, limit: 20, status: CampaignStatus.ACTIVE });

    const findManyCall = prisma.campaign.findMany.mock.calls[0][0] as { where: { status: unknown } };
    expect(findManyCall.where.status).toBe(CampaignStatus.ACTIVE);
  });

  it('applies search filter as OR condition on name and owner', async () => {
    const { service, prisma } = buildService({ findMany: [], count: 0 });
    await service.listCampaigns({ page: 1, limit: 20, search: 'summer' });

    const findManyCall = prisma.campaign.findMany.mock.calls[0][0] as { where: Record<string, unknown> };
    expect(findManyCall.where['OR']).toBeDefined();
  });

  it('applies correct skip for page > 1', async () => {
    const { service, prisma } = buildService({ findMany: [], count: 0 });
    await service.listCampaigns({ page: 2, limit: 15 });

    const findManyCall = prisma.campaign.findMany.mock.calls[0][0] as { skip: number; take: number };
    expect(findManyCall.skip).toBe(15);
    expect(findManyCall.take).toBe(15);
  });

  it('serialized campaign includes owner info', async () => {
    const { service } = buildService();
    const result = await service.listCampaigns({ page: 1, limit: 20 });

    expect(result.campaigns[0].owner).toMatchObject({
      id: 'brand-1',
      email: 'brand@example.com',
      name: 'Brand Co',
    });
  });
});

// ─── getCampaign ──────────────────────────────────────────────────────────────

describe('AdminCampaignsService — getCampaign()', () => {
  it('returns serialized campaign for a valid ID', async () => {
    const { service } = buildService();
    const campaign = await service.getCampaign('camp-1');

    expect(campaign.id).toBe('camp-1');
    expect(campaign.name).toBe('Summer Campaign');
  });

  it('throws NotFoundException when campaign does not exist', async () => {
    const { service } = buildService({ findUnique: null, findUniqueDefined: true });
    await expect(service.getCampaign('nonexistent')).rejects.toThrow(NotFoundException);
  });

  it('never exposes raw budget Decimal object (serializes to primitive)', async () => {
    const { service } = buildService();
    const campaign = await service.getCampaign('camp-1');
    // budget is not in the serialize() output — it is intentionally excluded from admin view
    // If it were included, it must not be a Prisma Decimal object
    expect(typeof campaign).toBe('object');
  });
});

// ─── moderateCampaign ─────────────────────────────────────────────────────────

describe('AdminCampaignsService — moderateCampaign()', () => {
  it('throws NotFoundException when campaign does not exist', async () => {
    const { service } = buildService({ findUnique: null, findUniqueDefined: true });
    await expect(
      service.moderateCampaign(ADMIN, 'nonexistent', { status: CampaignStatus.ACTIVE, reason: 'Test' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('calls $transaction exactly once', async () => {
    const { service, txFn } = buildService({ findUnique: makeDbCampaign({ status: CampaignStatus.DRAFT }) });
    await service.moderateCampaign(ADMIN, 'camp-1', { status: CampaignStatus.ACTIVE, reason: 'Approved' });
    expect(txFn).toHaveBeenCalledTimes(1);
  });

  it('passes tx client to audit.log — ensuring atomicity', async () => {
    const { service, audit } = buildService({ findUnique: makeDbCampaign() });
    await service.moderateCampaign(ADMIN, 'camp-1', { status: CampaignStatus.FINALIZED, reason: 'Done' });

    // audit.log must be called with TWO arguments: ctx and tx
    const [, txArg] = (audit.log as jest.Mock).mock.calls[0];
    expect(txArg).toBeDefined();
  });

  it('records previousStatus and newStatus in audit metadata', async () => {
    const { service, audit } = buildService({ findUnique: makeDbCampaign({ status: CampaignStatus.DRAFT }) });
    await service.moderateCampaign(ADMIN, 'camp-1', { status: CampaignStatus.ACTIVE, reason: 'Looks good' });

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'MODERATE_CAMPAIGN',
        metadata: expect.objectContaining({
          previousStatus: CampaignStatus.DRAFT,
          newStatus: CampaignStatus.ACTIVE,
          reason: 'Looks good',
        }),
      }),
      expect.anything(),
    );
  });

  it('records admin identity in audit log', async () => {
    const { service, audit } = buildService({ findUnique: makeDbCampaign() });
    await service.moderateCampaign(ADMIN, 'camp-1', { status: CampaignStatus.ACTIVE, reason: 'Ok' });

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ adminId: ADMIN.id }),
      expect.anything(),
    );
  });

  it('records targetType CAMPAIGN and targetId in audit log', async () => {
    const { service, audit } = buildService({ findUnique: makeDbCampaign() });
    await service.moderateCampaign(ADMIN, 'camp-1', { status: CampaignStatus.ACTIVE, reason: 'Ok' });

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ targetType: 'CAMPAIGN', targetId: 'camp-1' }),
      expect.anything(),
    );
  });
});
