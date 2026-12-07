import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, CampaignStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SafeUser } from '../auth/auth.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';

/** Valid status transitions (architecture.md §5.2). */
const TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  [CampaignStatus.DRAFT]: [CampaignStatus.ACTIVE],
  [CampaignStatus.ACTIVE]: [CampaignStatus.UNDER_REVIEW],
  [CampaignStatus.UNDER_REVIEW]: [CampaignStatus.FINALIZED],
  [CampaignStatus.FINALIZED]: [],
};

const campaignInclude = {
  targets: true,
  participants: {
    include: {
      user: { select: { id: true, email: true, name: true, role: true } },
    },
  },
  _count: { select: { submissions: true, invitations: true } },
} satisfies Prisma.CampaignInclude;

type CampaignWithRelations = Prisma.CampaignGetPayload<{ include: typeof campaignInclude }>;

function serialize(c: CampaignWithRelations) {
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
    targets: c.targets.map((t) => ({
      id: t.id,
      metricName: t.metricName,
      operator: t.operator,
      targetValue: t.targetValue,
    })),
    participants: c.participants.map((p) => ({
      userId: p.user.id,
      email: p.user.email,
      name: p.user.name,
      joinedAt: p.joinedAt,
    })),
    submissionCount: c._count.submissions,
  };
}

@Injectable()
export class CampaignsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Create a campaign (with its performance targets) as DRAFT. */
  async create(user: SafeUser, dto: CreateCampaignDto) {
    if (user.role !== UserRole.BRAND) {
      throw new ForbiddenException('Only brands can create campaigns');
    }
    if (new Date(dto.endDate) <= new Date(dto.startDate)) {
      throw new BadRequestException('endDate must be after startDate');
    }

    const campaign = await this.prisma.campaign.create({
      data: {
        ownerId: user.id,
        name: dto.name.trim(),
        description: dto.description?.trim() ?? null,
        platform: dto.platform,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
        budget: dto.budget,
        currency: dto.currency ?? 'NGN',
        targets: {
          create: dto.targets.map((t) => ({
            metricName: t.metricName,
            operator: t.operator,
            targetValue: t.targetValue,
          })),
        },
      },
      include: campaignInclude,
    });
    return serialize(campaign);
  }

  /** List: brands see owned campaigns; influencers see campaigns they joined. */
  async listForUser(user: SafeUser) {
    if (user.role === UserRole.BRAND) {
      const campaigns = await this.prisma.campaign.findMany({
        where: { ownerId: user.id },
        orderBy: { createdAt: 'desc' },
        include: campaignInclude,
      });
      return campaigns.map(serialize);
    }
    const parts = await this.prisma.campaignParticipant.findMany({
      where: { userId: user.id },
      include: { campaign: { include: campaignInclude } },
      orderBy: { joinedAt: 'desc' },
    });
    return parts.map((p) => serialize(p.campaign as CampaignWithRelations));
  }

  /**
   * Load a campaign and verify access: owner (brand) or participant
   * (influencer). Service-layer check per architecture.md §7.
   */
  async getAccessible(user: SafeUser, id: string): Promise<CampaignWithRelations> {
    const campaign = await this.prisma.campaign.findUnique({
      where: { id },
      include: campaignInclude,
    });
    if (!campaign) throw new NotFoundException('Campaign not found');

    if (user.role === UserRole.BRAND) {
      if (campaign.ownerId !== user.id) {
        throw new ForbiddenException('You do not have access to this campaign');
      }
      return campaign;
    }

    const isParticipant = campaign.participants.some((p) => p.user.id === user.id);
    if (!isParticipant) {
      throw new ForbiddenException('You do not have access to this campaign');
    }
    return campaign;
  }

  async get(user: SafeUser, id: string) {
    return serialize(await this.getAccessible(user, id));
  }

  /** Load a campaign verifying the caller owns it. */
  async getOwned(user: SafeUser, id: string): Promise<CampaignWithRelations> {
    const campaign = await this.prisma.campaign.findUnique({
      where: { id },
      include: campaignInclude,
    });
    if (!campaign) throw new NotFoundException('Campaign not found');
    if (campaign.ownerId !== user.id) {
      throw new ForbiddenException('You do not own this campaign');
    }
    return campaign;
  }

  /** PATCH — only in DRAFT. */
  async update(user: SafeUser, id: string, dto: UpdateCampaignDto) {
    const campaign = await this.getOwned(user, id);
    if (campaign.status !== CampaignStatus.DRAFT) {
      throw new BadRequestException('Campaign can only be edited while in DRAFT status');
    }
    if (dto.startDate || dto.endDate) {
      const start = new Date(dto.startDate ?? campaign.startDate.toISOString());
      const end = new Date(dto.endDate ?? campaign.endDate.toISOString());
      if (end <= start) {
        throw new BadRequestException('endDate must be after startDate');
      }
    }

    const { targets, ...fields } = dto;
    const data: Prisma.CampaignUpdateInput = {};
    if (fields.name != null) data.name = fields.name.trim();
    if (fields.description != null) data.description = fields.description.trim();
    if (fields.platform != null) data.platform = fields.platform;
    if (fields.startDate != null) data.startDate = new Date(fields.startDate);
    if (fields.endDate != null) data.endDate = new Date(fields.endDate);
    if (fields.budget != null) data.budget = fields.budget;
    if (fields.currency != null) data.currency = fields.currency;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (targets != null) {
        await tx.performanceTarget.deleteMany({ where: { campaignId: id } });
      }
      return tx.campaign.update({
        where: { id },
        data: {
          ...data,
          ...(targets != null
            ? {
                targets: {
                  create: targets.map((t) => ({
                    metricName: t.metricName,
                    operator: t.operator,
                    targetValue: t.targetValue,
                  })),
                },
              }
            : {}),
        },
        include: campaignInclude,
      });
    });
    return serialize(updated);
  }

  /** Status transition with the allowed-transition machine. */
  async updateStatus(user: SafeUser, id: string, next: CampaignStatus) {
    const campaign = await this.getOwned(user, id);
    const allowed = TRANSITIONS[campaign.status];
    if (next === campaign.status) {
      throw new BadRequestException(`Campaign is already ${next}`);
    }
    if (!allowed.includes(next)) {
      throw new BadRequestException(
        `Invalid transition: ${campaign.status} → ${next}. Allowed: ${allowed.join(', ') || 'none'}`,
      );
    }
    const updated = await this.prisma.campaign.update({
      where: { id },
      data: { status: next },
      include: campaignInclude,
    });
    return serialize(updated);
  }
}
