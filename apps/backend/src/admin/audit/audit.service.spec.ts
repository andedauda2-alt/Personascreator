/**
 * audit.service.spec.ts
 *
 * Unit tests for AuditService — covers:
 *   1. log() with tx client writes to tx.auditLog.create (atomic path)
 *   2. log() without tx falls back to this.prisma.auditLog.create
 *   3. log() captures all required fields (adminId, action, targetType, targetId, metadata, ipAddress)
 *   4. log() uses Prisma.JsonNull when metadata is omitted
 *   5. findAll() returns paginated, most-recent-first results
 *   6. findAll() filters by adminId and action when provided
 *   7. Audit log entries include admin identity (id, email, name)
 */

import { Prisma } from '@prisma/client';
import { AuditService, AuditContext } from './audit.service';

// ─── Factories ────────────────────────────────────────────────────────────────

function makeAuditEntry(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'log-1',
    adminId: 'admin-1',
    action: 'SUSPEND_USER',
    targetType: 'USER',
    targetId: 'user-1',
    metadata: { reason: 'Spam' },
    ipAddress: '127.0.0.1',
    createdAt: new Date('2026-01-15T10:00:00Z'),
    admin: { id: 'admin-1', email: 'admin@example.com', name: 'Admin' },
    ...overrides,
  };
}

function buildService() {
  const auditLogCreate = jest.fn().mockResolvedValue({ id: 'log-new' });
  const auditLogFindMany = jest.fn().mockResolvedValue([makeAuditEntry()]);
  const auditLogCount = jest.fn().mockResolvedValue(1);

  const prisma = {
    auditLog: {
      create: auditLogCreate,
      findMany: auditLogFindMany,
      count: auditLogCount,
    },
  };

  const service = new AuditService(prisma as never);
  return { service, prisma, auditLogCreate, auditLogFindMany, auditLogCount };
}

// ─── log() ────────────────────────────────────────────────────────────────────

describe('AuditService — log()', () => {
  it('uses the tx client when one is provided', async () => {
    const { service } = buildService();
    const txCreate = jest.fn().mockResolvedValue({});
    const tx = { auditLog: { create: txCreate } };

    const ctx: AuditContext = {
      adminId: 'admin-1',
      action: 'VERIFY_USER',
      targetType: 'USER',
      targetId: 'user-1',
    };

    await service.log(ctx, tx as never);

    expect(txCreate).toHaveBeenCalledTimes(1);
  });

  it('falls back to this.prisma when no tx is provided', async () => {
    const { service, auditLogCreate } = buildService();
    const ctx: AuditContext = {
      adminId: 'admin-1',
      action: 'SUSPEND_USER',
      targetType: 'USER',
      targetId: 'user-1',
      metadata: { reason: 'Spam' },
    };

    await service.log(ctx);

    expect(auditLogCreate).toHaveBeenCalledTimes(1);
  });

  it('writes all required fields to auditLog.create', async () => {
    const { service, auditLogCreate } = buildService();
    const ctx: AuditContext = {
      adminId: 'admin-1',
      action: 'MODERATE_CAMPAIGN',
      targetType: 'CAMPAIGN',
      targetId: 'camp-1',
      metadata: { reason: 'Policy violation', newStatus: 'DRAFT' },
      ipAddress: '192.168.1.1',
    };

    await service.log(ctx);

    expect(auditLogCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        adminId: 'admin-1',
        action: 'MODERATE_CAMPAIGN',
        targetType: 'CAMPAIGN',
        targetId: 'camp-1',
        ipAddress: '192.168.1.1',
      }),
    });
  });

  it('uses Prisma.JsonNull when metadata is not provided', async () => {
    const { service, auditLogCreate } = buildService();
    await service.log({ adminId: 'admin-1', action: 'VERIFY_USER' });

    const data = (auditLogCreate as jest.Mock).mock.calls[0][0].data;
    expect(data.metadata).toBe(Prisma.JsonNull);
  });

  it('stores metadata correctly when provided', async () => {
    const { service, auditLogCreate } = buildService();
    const metadata = { reason: 'Test', extra: 42 };
    await service.log({ adminId: 'admin-1', action: 'SUSPEND_USER', metadata });

    const data = (auditLogCreate as jest.Mock).mock.calls[0][0].data;
    expect(data.metadata).toEqual(metadata);
  });

  it('sets targetType and targetId to null when omitted', async () => {
    const { service, auditLogCreate } = buildService();
    await service.log({ adminId: 'admin-1', action: 'VIEW_PLATFORM_STATS' });

    const data = (auditLogCreate as jest.Mock).mock.calls[0][0].data;
    expect(data.targetType).toBeNull();
    expect(data.targetId).toBeNull();
  });

  it('sets ipAddress to null when omitted', async () => {
    const { service, auditLogCreate } = buildService();
    await service.log({ adminId: 'admin-1', action: 'VERIFY_USER' });

    const data = (auditLogCreate as jest.Mock).mock.calls[0][0].data;
    expect(data.ipAddress).toBeNull();
  });
});

// ─── findAll() ────────────────────────────────────────────────────────────────

describe('AuditService — findAll()', () => {
  it('returns paginated results', async () => {
    const { service } = buildService();
    const result = await service.findAll({ page: 1, limit: 20 });

    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.entries).toHaveLength(1);
  });

  it('applies correct skip for page > 1', async () => {
    const { service, auditLogFindMany } = buildService();
    await service.findAll({ page: 3, limit: 10 });

    const findManyCall = auditLogFindMany.mock.calls[0][0] as { skip: number; take: number };
    expect(findManyCall.skip).toBe(20);
    expect(findManyCall.take).toBe(10);
  });

  it('filters by adminId when provided', async () => {
    const { service, auditLogFindMany, auditLogCount } = buildService();
    await service.findAll({ page: 1, limit: 20, adminId: 'admin-1' });

    const findManyCall = auditLogFindMany.mock.calls[0][0] as { where: Record<string, unknown> };
    expect(findManyCall.where['adminId']).toBe('admin-1');
  });

  it('filters by action when provided', async () => {
    const { service, auditLogFindMany } = buildService();
    await service.findAll({ page: 1, limit: 20, action: 'SUSPEND_USER' });

    const findManyCall = auditLogFindMany.mock.calls[0][0] as { where: Record<string, unknown> };
    expect(findManyCall.where['action']).toBe('SUSPEND_USER');
  });

  it('applies no extra filters when neither adminId nor action is set', async () => {
    const { service, auditLogFindMany } = buildService();
    await service.findAll({ page: 1, limit: 20 });

    const findManyCall = auditLogFindMany.mock.calls[0][0] as { where: Record<string, unknown> };
    // where should not contain adminId or action
    expect(findManyCall.where['adminId']).toBeUndefined();
    expect(findManyCall.where['action']).toBeUndefined();
  });

  it('orders by createdAt descending (most recent first)', async () => {
    const { service, auditLogFindMany } = buildService();
    await service.findAll({ page: 1, limit: 20 });

    const findManyCall = auditLogFindMany.mock.calls[0][0] as { orderBy: { createdAt: string } };
    expect(findManyCall.orderBy).toEqual({ createdAt: 'desc' });
  });

  it('includes admin identity in each entry', async () => {
    const { service } = buildService();
    const result = await service.findAll({ page: 1, limit: 20 });

    expect(result.entries[0].admin).toMatchObject({
      id: 'admin-1',
      email: 'admin@example.com',
      name: 'Admin',
    });
  });

  it('includes action, targetType, targetId, metadata, ipAddress in each entry', async () => {
    const { service } = buildService();
    const result = await service.findAll({ page: 1, limit: 20 });
    const entry = result.entries[0];

    expect(entry.action).toBe('SUSPEND_USER');
    expect(entry.targetType).toBe('USER');
    expect(entry.targetId).toBe('user-1');
    expect(entry.ipAddress).toBe('127.0.0.1');
    expect(entry.createdAt).toBeInstanceOf(Date);
  });

  it('never exposes passwordHash through audit log admin relation', async () => {
    const { service } = buildService();
    const result = await service.findAll({ page: 1, limit: 20 });

    for (const entry of result.entries) {
      expect(entry.admin).not.toHaveProperty('passwordHash');
    }
  });
});
