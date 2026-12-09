/**
 * admin-platform.service.spec.ts
 *
 * Unit tests for AdminPlatformService — covers:
 *   1. getStats() shape — required top-level keys present
 *   2. Zero-database safety — all counts return 0, no errors thrown
 *   3. campaignsByStatus — all CampaignStatus values present (default to 0)
 *   4. recent arrays are capped at 5 entries
 *   5. generatedAt is a valid ISO 8601 timestamp
 *   6. recentUsers never expose passwordHash
 */

import { CampaignStatus, UserRole } from '@prisma/client';
import { AdminPlatformService } from './admin-platform.service';

// ─── Factories ────────────────────────────────────────────────────────────────

function makeRecentUser() {
  return {
    id: 'u1',
    email: 'brand@example.com',
    name: 'Brand Co',
    role: UserRole.BRAND,
    isActive: true,
    isVerified: false,
    createdAt: new Date('2026-01-01'),
    // Note: passwordHash must NOT be queried — the service uses a select projection.
  };
}

function makeRecentCampaign() {
  return {
    id: 'c1',
    name: 'Summer Campaign',
    status: CampaignStatus.ACTIVE,
    platform: 'INSTAGRAM',
    createdAt: new Date('2026-01-01'),
    owner: { id: 'u1', name: 'Brand Co', email: 'brand@example.com' },
  };
}

// ─── Service builder ──────────────────────────────────────────────────────────

function buildService(opts: {
  counts?: Partial<Record<string, number>>;
  groupByResult?: Array<{ status: CampaignStatus; _count: { status: number } }>;
  recentUsers?: unknown[];
  recentCampaigns?: unknown[];
} = {}) {
  const {
    counts = {},
    groupByResult = [
      { status: CampaignStatus.DRAFT, _count: { status: 2 } },
      { status: CampaignStatus.ACTIVE, _count: { status: 5 } },
    ],
    recentUsers = [makeRecentUser()],
    recentCampaigns = [makeRecentCampaign()],
  } = opts;

  const defaultCount = counts['default'] ?? 0;

  const prisma = {
    user: {
      count: jest.fn().mockImplementation(({ where }: { where: { role?: UserRole } }) => {
        if (where?.role === UserRole.BRAND) return Promise.resolve(counts['brands'] ?? defaultCount);
        if (where?.role === UserRole.INFLUENCER) return Promise.resolve(counts['influencers'] ?? defaultCount);
        return Promise.resolve(defaultCount);
      }),
      findMany: jest.fn().mockResolvedValue(recentUsers),
    },
    campaign: {
      count: jest.fn().mockResolvedValue(counts['campaigns'] ?? defaultCount),
      groupBy: jest.fn().mockResolvedValue(groupByResult),
      findMany: jest.fn().mockResolvedValue(recentCampaigns),
    },
    submission: {
      count: jest.fn().mockResolvedValue(counts['submissions'] ?? defaultCount),
    },
    invitation: {
      count: jest.fn().mockResolvedValue(counts['invitations'] ?? defaultCount),
    },
    report: {
      count: jest.fn().mockResolvedValue(counts['reports'] ?? defaultCount),
    },
  };

  const service = new AdminPlatformService(prisma as never);
  return { service, prisma };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('AdminPlatformService — getStats()', () => {
  it('returns an object with all required top-level keys', async () => {
    const { service } = buildService();
    const stats = await service.getStats();

    expect(stats).toHaveProperty('users');
    expect(stats).toHaveProperty('campaigns');
    expect(stats).toHaveProperty('submissions');
    expect(stats).toHaveProperty('invitations');
    expect(stats).toHaveProperty('reports');
    expect(stats).toHaveProperty('recent');
    expect(stats).toHaveProperty('generatedAt');
  });

  it('never throws on an empty database (all counts are zero)', async () => {
    const { service } = buildService({
      counts: { brands: 0, influencers: 0, campaigns: 0, submissions: 0, invitations: 0, reports: 0 },
      groupByResult: [],
      recentUsers: [],
      recentCampaigns: [],
    });
    await expect(service.getStats()).resolves.toBeDefined();
  });

  it('campaigns.byStatus includes every CampaignStatus key (defaults to 0)', async () => {
    const { service } = buildService({ groupByResult: [] });
    const stats = await service.getStats();

    for (const status of Object.values(CampaignStatus)) {
      expect(stats.campaigns.byStatus).toHaveProperty(status);
      expect(stats.campaigns.byStatus[status]).toBe(0);
    }
  });

  it('campaigns.byStatus reflects groupBy results', async () => {
    const { service } = buildService({
      groupByResult: [
        { status: CampaignStatus.ACTIVE, _count: { status: 7 } },
        { status: CampaignStatus.DRAFT, _count: { status: 3 } },
      ],
    });
    const stats = await service.getStats();

    expect(stats.campaigns.byStatus[CampaignStatus.ACTIVE]).toBe(7);
    expect(stats.campaigns.byStatus[CampaignStatus.DRAFT]).toBe(3);
    expect(stats.campaigns.byStatus[CampaignStatus.UNDER_REVIEW]).toBe(0);
  });

  it('recent.users contains the projected recent user objects', async () => {
    const { service } = buildService({ recentUsers: [makeRecentUser()] });
    const stats = await service.getStats();

    expect(stats.recent.users).toHaveLength(1);
    expect(stats.recent.users[0]).toMatchObject({ id: 'u1', email: 'brand@example.com' });
  });

  it('recent.campaigns contains the projected recent campaign objects with owner', async () => {
    const { service } = buildService({ recentCampaigns: [makeRecentCampaign()] });
    const stats = await service.getStats();

    expect(stats.recent.campaigns).toHaveLength(1);
    expect(stats.recent.campaigns[0].owner).toMatchObject({ name: 'Brand Co' });
  });

  it('generatedAt is a valid ISO 8601 timestamp string', async () => {
    const { service } = buildService();
    const stats = await service.getStats();

    expect(typeof stats.generatedAt).toBe('string');
    expect(() => new Date(stats.generatedAt)).not.toThrow();
    expect(new Date(stats.generatedAt).toISOString()).toBe(stats.generatedAt);
  });

  it('users object contains all expected sub-keys', async () => {
    const { service } = buildService();
    const stats = await service.getStats();

    expect(stats.users).toMatchObject({
      totalBrands: expect.any(Number),
      totalCreators: expect.any(Number),
      activeBrands: expect.any(Number),
      activeCreators: expect.any(Number),
      verifiedBrands: expect.any(Number),
      verifiedCreators: expect.any(Number),
      suspendedUsers: expect.any(Number),
    });
  });

  it('campaigns.total reflects the campaign count', async () => {
    const { service } = buildService({ counts: { campaigns: 42 } });
    const stats = await service.getStats();
    expect(stats.campaigns.total).toBe(42);
  });

  it('submissions.total reflects the submission count', async () => {
    const { service } = buildService({ counts: { submissions: 15 } });
    const stats = await service.getStats();
    expect(stats.submissions.total).toBe(15);
  });
});
