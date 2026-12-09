import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SafeUser } from '../../auth/auth.service';
import { ListUsersQueryDto, SuspendUserDto } from './dto/admin-users.dto';

/** Fields returned to admin — includes admin-only fields, strips passwordHash. */
function safeAdminUser(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  isVerified: boolean;
  suspendedAt: Date | null;
  suspendedReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  brandProfile?: { companyName: string; industry: string | null; website: string | null } | null;
  influencerProfile?: { handle: string | null; primaryPlatform: string | null; bio: string | null } | null;
  _count?: { ownedCampaigns: number; submissions: number };
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    isVerified: user.isVerified,
    suspendedAt: user.suspendedAt,
    suspendedReason: user.suspendedReason,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    brandProfile: user.brandProfile ?? null,
    influencerProfile: user.influencerProfile ?? null,
    stats: user._count
      ? {
          campaigns: user._count.ownedCampaigns,
          submissions: user._count.submissions,
        }
      : undefined,
  };
}

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listUsers(query: ListUsersQueryDto) {
    const { role, search, page = 1, limit = 20 } = query;

    // FIX (issue #1): role filter is restricted to BRAND/INFLUENCER regardless
    // of what was supplied.  SUPER_ADMIN is never queryable from this endpoint.
    const allowedRoles: UserRole[] = [UserRole.BRAND, UserRole.INFLUENCER];
    const resolvedRole =
      role && allowedRoles.includes(role) ? role : undefined;

    const where = {
      role: resolvedRole
        ? { equals: resolvedRole }
        : { in: allowedRoles },
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' as const } },
              { email: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          brandProfile: { select: { companyName: true, industry: true, website: true } },
          influencerProfile: { select: { handle: true, primaryPlatform: true, bio: true } },
          _count: { select: { ownedCampaigns: true, submissions: true } },
        },
      }),
    ]);

    return {
      total,
      page,
      limit,
      users: users.map(safeAdminUser),
    };
  }

  async getUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        brandProfile: true,
        influencerProfile: true,
        _count: { select: { ownedCampaigns: true, submissions: true } },
      },
    });
    if (!user || user.role === UserRole.SUPER_ADMIN) {
      throw new NotFoundException('User not found');
    }
    return safeAdminUser(user);
  }

  /** Mark a Brand or Creator account as verified. */
  async verifyUser(admin: SafeUser, userId: string, ipAddress?: string) {
    const user = await this.requireNonAdmin(userId);
    if (user.isVerified) {
      throw new BadRequestException('User is already verified');
    }

    // FIX (issue #2): pass tx so the audit write is atomic with the update.
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { isVerified: true },
      });
      await this.audit.log(
        {
          adminId: admin.id,
          action: 'VERIFY_USER',
          targetType: 'USER',
          targetId: userId,
          metadata: { userName: user.name, userEmail: user.email, role: user.role },
          ipAddress,
        },
        tx,
      );
    });

    return this.getUser(userId);
  }

  /** Suspend (deactivate) an account with an auditable reason. */
  async suspendUser(admin: SafeUser, userId: string, dto: SuspendUserDto, ipAddress?: string) {
    const user = await this.requireNonAdmin(userId);
    if (!user.isActive) {
      throw new BadRequestException('User is already suspended');
    }

    // FIX (issue #2): pass tx.
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          suspendedAt: new Date(),
          suspendedReason: dto.reason,
        },
      });
      await this.audit.log(
        {
          adminId: admin.id,
          action: 'SUSPEND_USER',
          targetType: 'USER',
          targetId: userId,
          metadata: {
            userName: user.name,
            userEmail: user.email,
            role: user.role,
            reason: dto.reason,
          },
          ipAddress,
        },
        tx,
      );
    });

    return this.getUser(userId);
  }

  /** Reactivate a previously suspended account. */
  async reactivateUser(admin: SafeUser, userId: string, ipAddress?: string) {
    const user = await this.requireNonAdmin(userId);
    if (user.isActive) {
      throw new BadRequestException('User is not suspended');
    }

    // FIX (issue #2): pass tx.
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          isActive: true,
          suspendedAt: null,
          suspendedReason: null,
        },
      });
      await this.audit.log(
        {
          adminId: admin.id,
          action: 'REACTIVATE_USER',
          targetType: 'USER',
          targetId: userId,
          metadata: { userName: user.name, userEmail: user.email, role: user.role },
          ipAddress,
        },
        tx,
      );
    });

    return this.getUser(userId);
  }

  /** Load a non-SUPER_ADMIN user or throw 404. */
  private async requireNonAdmin(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role === UserRole.SUPER_ADMIN) {
      throw new NotFoundException('User not found');
    }
    return user;
  }
}
