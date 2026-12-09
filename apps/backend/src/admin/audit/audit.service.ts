import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type AuditAction =
  | 'VERIFY_USER'
  | 'SUSPEND_USER'
  | 'REACTIVATE_USER'
  | 'MODERATE_CAMPAIGN'
  | 'VIEW_PLATFORM_STATS';

export type AuditTargetType = 'USER' | 'CAMPAIGN' | 'PLATFORM';

export interface AuditContext {
  adminId: string;
  action: AuditAction;
  targetType?: AuditTargetType;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

/**
 * A Prisma transaction client — the subset of PrismaClient exposed inside
 * $transaction(async (tx) => { ... }).  We accept it as a parameter so callers
 * inside a transaction pass `tx` and the audit write is part of the same atomic
 * operation.  Callers outside a transaction pass nothing and we fall back to the
 * module-level PrismaService instance.
 */
type TxClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

/**
 * AuditService — records every mutating admin action to audit_logs.
 *
 * FIX (issue #2): log() now accepts an optional transaction client `tx`.
 * Every caller that runs inside a $transaction MUST pass the tx client so
 * the audit write is atomic with the action it records.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(ctx: AuditContext, tx?: TxClient): Promise<void> {
    const client = tx ?? this.prisma;
    await client.auditLog.create({
      data: {
        adminId: ctx.adminId,
        action: ctx.action,
        targetType: ctx.targetType ?? null,
        targetId: ctx.targetId ?? null,
        metadata: (ctx.metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        ipAddress: ctx.ipAddress ?? null,
      },
    });
  }

  /** Paginated audit log — most recent first. */
  async findAll(opts: { page: number; limit: number; adminId?: string; action?: string }) {
    const { page, limit, adminId, action } = opts;
    const where = {
      ...(adminId ? { adminId } : {}),
      ...(action ? { action } : {}),
    };

    const [total, entries] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          admin: { select: { id: true, email: true, name: true } },
        },
      }),
    ]);

    return {
      total,
      page,
      limit,
      entries: entries.map((e) => ({
        id: e.id,
        admin: e.admin,
        action: e.action,
        targetType: e.targetType,
        targetId: e.targetId,
        metadata: e.metadata,
        ipAddress: e.ipAddress,
        createdAt: e.createdAt,
      })),
    };
  }
}
