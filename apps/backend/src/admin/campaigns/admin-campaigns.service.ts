import { Injectable, NotFoundException } from '@nestjs/common';
import { CampaignStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SafeUser } from '../../auth/auth.service';
import { ListCampaignsQueryDto, ModerateCampaignDto } from './dto/admin-campaigns.dto';

const adminCampaignInclude = {
  owner: { select: { id: true, email: true, name: true, role: true } },
  targets: true,
  _count: { select: { submissions: true, invitations: true, participants: true } },
} satisfies Prisma.CampaignInclude;

type AdminCampaignRow = Prisma.CampaignGetPayload<{ include: typeof adminCampaignInclude }>;

function serialize(c: AdminCampaignRow) {
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    platform: c.platform,
    startDate: c.startDate,
    endDate: c.endDate,
    budget: c.budget,
    currency: c.currency,
    status: c.status,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    owner: c.owner,
    targets: c.targets.map((t) => ({
      id: t.id,
      metricName: t.metricName,
      operator: t.operator,
      targetValue: t.targetValue,
    })),
    stats: {
      submissions: c._count.submissions,
      invitations: c._count.invitations,
      participants: c._count.participants,
    },
  };
}

@Injectable()
export class AdminCampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listCampaigns(query: ListCampaignsQueryDto) {
    const { status, search, page = 1, limit = 20 } = query;

    const where: Prisma.CampaignWhereInput = {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { owner: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [total, campaigns] = await Promise.all([
      this.prisma.campaign.count({ where }),
      this.prisma.campaign.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: adminCampaignInclude,
      }),
    ]);

    return {
      total,
      page,
      limit,
      campaigns: campaigns.map(serialize),
    };
  }

  async getCampaign(id: string) {
    const campaign = await this.prisma.campaign.findUnique({
      where: { id },
      include: adminCampaignInclude,
    });
    if (!campaign) throw new NotFoundException('Campaign not found');
    return serialize(campaign);
  }

  /**
   * Force-set a campaign status bypassing the normal owner-driven transition
   * machine. Used for moderation (e.g. returning an ACTIVE campaign to DRAFT,
   * or hard-finalising a stale UNDER_REVIEW campaign).
   */
  async moderateCampaign(
    admin: SafeUser,
    id: string,
    dto: ModerateCampaignDto,
    ipAddress?: string,
  ) {
    const campaign = await this.prisma.campaign.findUnique({ where: { id } });
    if (!campaign) throw new NotFoundException('Campaign not found');

    const previousStatus = campaign.status;

    await this.prisma.$transaction(async (tx) => {
      await tx.campaign.update({
        where: { id },
        data: { status: dto.status },
      });
      // Pass tx so the audit write is atomic with the campaign update.
      await this.audit.log(
        {
          adminId: admin.id,
          action: 'MODERATE_CAMPAIGN',
          targetType: 'CAMPAIGN',
          targetId: id,
          metadata: {
            campaignName: campaign.name,
            previousStatus,
            newStatus: dto.status,
            reason: dto.reason,
          },
          ipAddress,
        },
        tx,
      );
    });

    return this.getCampaign(id);
  }
}
