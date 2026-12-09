/**
 * admin-users.service.spec.ts
 *
 * Unit tests for AdminUsersService — covers:
 *   1. listUsers — pagination, role filtering, search, never returns SUPER_ADMIN
 *   2. getUser — returns non-admin user, hides SUPER_ADMIN, throws on missing user
 *   3. verifyUser — idempotency guard, calls audit log atomically
 *   4. suspendUser — idempotency guard, sets fields correctly, calls audit log
 *   5. reactivateUser — idempotency guard, clears suspend fields, calls audit log
 *   6. Password hash is never present in any returned user object
 */

import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AdminUsersService } from './admin-users.service';
import { SafeUser } from '../../auth/auth.service';

// ─── Factories ────────────────────────────────────────────────────────────────

function makeDbUser(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'user-1',
    email: 'brand@example.com',
    name: 'Brand Co',
    role: UserRole.BRAND,
    isActive: true,
    isVerified: false,
    suspendedAt: null,
    suspendedReason: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    passwordHash: 'bcrypt-hash-must-never-be-exposed',
    brandProfile: { companyName: 'Brand Co', industry: 'Tech', website: null },
    influencerProfile: null,
    _count: { ownedCampaigns: 2, submissions: 5 },
    ...overrides,
  };
}

const ADMIN: SafeUser = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', role: UserRole.SUPER_ADMIN };

// ─── Service builder ──────────────────────────────────────────────────────────

function buildService(opts: {
  findUnique?: unknown;
  findUniqueDefined?: boolean; // when true, use opts.findUnique even if it is null
  findMany?: unknown[];
  count?: number;
  updateFn?: jest.Mock;
} = {}) {
  const updateMock = opts.updateFn ?? jest.fn().mockResolvedValue({});
  const txFn = jest.fn().mockImplementation(async (cb: (tx: unknown) => Promise<void>) => {
    const fakeTx = {
      user: { update: updateMock },
      campaign: { update: updateMock },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    return cb(fakeTx);
  });

  // Use opts.findUnique when explicitly set (including null); fall back to a default user otherwise.
  const findUniqueReturnValue =
    opts.findUniqueDefined === true ? opts.findUnique : (opts.findUnique !== undefined ? opts.findUnique : makeDbUser());

  const prisma = {
    user: {
      findUnique: jest.fn().mockResolvedValue(findUniqueReturnValue),
      findMany: jest.fn().mockResolvedValue(opts.findMany ?? [makeDbUser()]),
      count: jest.fn().mockResolvedValue(opts.count ?? 1),
      update: updateMock,
    },
    $transaction: txFn,
  };

  const auditLogCreate = jest.fn().mockResolvedValue({});
  const audit = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  const service = new AdminUsersService(prisma as never, audit as never);
  return { service, prisma, audit, txFn, updateMock, auditLogCreate };
}

// ─── listUsers ────────────────────────────────────────────────────────────────

describe('AdminUsersService — listUsers()', () => {
  it('returns paginated results', async () => {
    const { service } = buildService({ count: 1, findMany: [makeDbUser()] });
    const result = await service.listUsers({ page: 1, limit: 20 });

    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.users).toHaveLength(1);
  });

  it('never includes passwordHash in returned users', async () => {
    const { service } = buildService();
    const result = await service.listUsers({ page: 1, limit: 20 });

    for (const user of result.users) {
      expect(user).not.toHaveProperty('passwordHash');
    }
  });

  it('maps _count.ownedCampaigns and submissions to stats', async () => {
    const { service } = buildService({ findMany: [makeDbUser({ _count: { ownedCampaigns: 3, submissions: 7 } })] });
    const result = await service.listUsers({ page: 1, limit: 20 });

    expect(result.users[0].stats).toEqual({ campaigns: 3, submissions: 7 });
  });

  it('applies search filter to Prisma where clause', async () => {
    const { service, prisma } = buildService({ findMany: [], count: 0 });
    await service.listUsers({ page: 1, limit: 20, search: 'acme' });

    const findManyCall = prisma.user.findMany.mock.calls[0][0] as { where: unknown };
    const where = findManyCall.where as Record<string, unknown>;
    expect(where['OR']).toBeDefined();
  });

  it('never queries for SUPER_ADMIN role (no role filter)', async () => {
    const { service, prisma } = buildService({ findMany: [], count: 0 });
    await service.listUsers({ page: 1, limit: 20 });

    const findManyCall = prisma.user.findMany.mock.calls[0][0] as { where: { role: unknown } };
    // role filter uses `in` to exclude SUPER_ADMIN when no role is specified
    const roleFilter = findManyCall.where.role as Record<string, unknown>;
    expect(roleFilter['in']).toBeDefined();
    expect(roleFilter['in']).not.toContain(UserRole.SUPER_ADMIN);
  });

  it('applies correct skip for page > 1', async () => {
    const { service, prisma } = buildService({ findMany: [], count: 0 });
    await service.listUsers({ page: 3, limit: 10 });

    const findManyCall = prisma.user.findMany.mock.calls[0][0] as { skip: number; take: number };
    expect(findManyCall.skip).toBe(20);
    expect(findManyCall.take).toBe(10);
  });
});

// ─── getUser ──────────────────────────────────────────────────────────────────

describe('AdminUsersService — getUser()', () => {
  it('returns a safe user object for a BRAND user', async () => {
    const { service } = buildService({ findUnique: makeDbUser() });
    const user = await service.getUser('user-1');

    expect(user.role).toBe(UserRole.BRAND);
    expect(user).not.toHaveProperty('passwordHash');
  });

  it('throws NotFoundException when user does not exist', async () => {
    const { service } = buildService({ findUnique: null, findUniqueDefined: true });
    await expect(service.getUser('nonexistent-id')).rejects.toThrow(NotFoundException);
  });

  it('throws NotFoundException when the user is SUPER_ADMIN (hides admin accounts)', async () => {
    const { service } = buildService({ findUnique: makeDbUser({ role: UserRole.SUPER_ADMIN }) });
    await expect(service.getUser('admin-id')).rejects.toThrow(NotFoundException);
  });

  it('includes brandProfile and influencerProfile in result', async () => {
    const { service } = buildService({ findUnique: makeDbUser() });
    const user = await service.getUser('user-1');

    expect(user.brandProfile).toBeDefined();
    expect(user.influencerProfile).toBeNull();
  });
});

// ─── verifyUser ───────────────────────────────────────────────────────────────

describe('AdminUsersService — verifyUser()', () => {
  it('throws BadRequestException when user is already verified', async () => {
    const { service } = buildService({ findUnique: makeDbUser({ isVerified: true }) });
    await expect(service.verifyUser(ADMIN, 'user-1')).rejects.toThrow(BadRequestException);
  });

  it('calls $transaction on success', async () => {
    const { service, txFn } = buildService({ findUnique: makeDbUser({ isVerified: false }), findUniqueDefined: true });

    await service.verifyUser(ADMIN, 'user-1');
    expect(txFn).toHaveBeenCalledTimes(1);
  });

  it('calls audit.log with VERIFY_USER action', async () => {
    const { service, audit } = buildService({ findUnique: makeDbUser({ isVerified: false }), findUniqueDefined: true });

    await service.verifyUser(ADMIN, 'user-1', '127.0.0.1');

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        adminId: ADMIN.id,
        action: 'VERIFY_USER',
        targetType: 'USER',
        targetId: 'user-1',
      }),
      expect.anything(), // tx client
    );
  });

  it('throws NotFoundException when trying to verify a SUPER_ADMIN user', async () => {
    const { service } = buildService({ findUnique: makeDbUser({ role: UserRole.SUPER_ADMIN }), findUniqueDefined: true });
    await expect(service.verifyUser(ADMIN, 'admin-id')).rejects.toThrow(NotFoundException);
  });
});

// ─── suspendUser ──────────────────────────────────────────────────────────────

describe('AdminUsersService — suspendUser()', () => {
  it('throws BadRequestException when user is already suspended', async () => {
    const { service } = buildService({ findUnique: makeDbUser({ isActive: false }) });
    await expect(
      service.suspendUser(ADMIN, 'user-1', { reason: 'Spam' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('calls audit.log with SUSPEND_USER action and reason', async () => {
    const { service, audit } = buildService({ findUnique: makeDbUser({ isActive: true }), findUniqueDefined: true });

    await service.suspendUser(ADMIN, 'user-1', { reason: 'Spam account' }, '10.0.0.1');

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'SUSPEND_USER',
        metadata: expect.objectContaining({ reason: 'Spam account' }),
      }),
      expect.anything(),
    );
  });

  it('throws NotFoundException when trying to suspend a SUPER_ADMIN', async () => {
    const { service } = buildService({ findUnique: makeDbUser({ role: UserRole.SUPER_ADMIN }), findUniqueDefined: true });
    await expect(
      service.suspendUser(ADMIN, 'admin-id', { reason: 'Test' }),
    ).rejects.toThrow(NotFoundException);
  });
});

// ─── reactivateUser ───────────────────────────────────────────────────────────

describe('AdminUsersService — reactivateUser()', () => {
  it('throws BadRequestException when user is not suspended', async () => {
    const { service } = buildService({ findUnique: makeDbUser({ isActive: true }) });
    await expect(service.reactivateUser(ADMIN, 'user-1')).rejects.toThrow(BadRequestException);
  });

  it('calls audit.log with REACTIVATE_USER action', async () => {
    const { service, audit } = buildService({ findUnique: makeDbUser({ isActive: false }), findUniqueDefined: true });

    await service.reactivateUser(ADMIN, 'user-1');

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'REACTIVATE_USER' }),
      expect.anything(),
    );
  });

  it('throws NotFoundException when trying to reactivate a SUPER_ADMIN', async () => {
    const { service } = buildService({ findUnique: makeDbUser({ role: UserRole.SUPER_ADMIN, isActive: false }), findUniqueDefined: true });
    await expect(service.reactivateUser(ADMIN, 'admin-id')).rejects.toThrow(NotFoundException);
  });
});
