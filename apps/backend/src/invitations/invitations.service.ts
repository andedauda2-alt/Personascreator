import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { Prisma, InvitationStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SafeUser } from '../auth/auth.service';
import { CampaignsService } from '../campaigns/campaigns.service';
import { MailService } from './mail.service';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (architecture.md §5)

type InvitationWithCampaign = Prisma.InvitationGetPayload<{
  include: { campaign: true; participant: true };
}>;

function serialize(i: InvitationWithCampaign) {
  return {
    id: i.id,
    campaignId: i.campaignId,
    campaignName: i.campaign.name,
    invitedEmail: i.invitedEmail,
    status: i.status,
    createdAt: i.createdAt,
    expiresAt: i.expiresAt,
    acceptedAt: i.acceptedAt,
    accepted: !!i.participant,
  };
}

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly campaigns: CampaignsService,
    private readonly mail: MailService,
  ) {}

  /** Brand owner invites an influencer by email. */
  async create(user: SafeUser, campaignId: string, email: string) {
    const campaign = await this.campaigns.getOwned(user, campaignId);
    if (campaign.status === 'FINALIZED') {
      throw new BadRequestException('Cannot invite to a finalized campaign');
    }

    const invitedEmail = email.toLowerCase().trim();
    if (invitedEmail === user.email) {
      throw new BadRequestException('You cannot invite yourself');
    }

    const existing = await this.prisma.invitation.findUnique({
      where: {
        unique_invitation_per_campaign: {
          campaignId,
          invitedEmail,
        },
      },
    });
    if (existing) {
      throw new ConflictException('This email has already been invited to this campaign');
    }

    const token = crypto.randomBytes(32).toString('hex');
    const invitation = await this.prisma.invitation.create({
      data: {
        campaignId,
        invitedEmail,
        token,
        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      },
      include: { campaign: true, participant: true },
    });

    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:3000';
    const acceptUrl = `${frontendUrl}/invitations/accept?token=${token}`;
    await this.mail.sendInvitation(invitedEmail, campaign.name, acceptUrl).catch(() => {
      // Email delivery failure must not break invitation creation.
    });

    // The token is only returned to the brand in dev (no SMTP) so the
    // flow is testable; it is also emailed to the influencer.
    return { ...serialize(invitation), acceptUrl };
  }

  async listForCampaign(user: SafeUser, campaignId: string) {
    await this.campaigns.getOwned(user, campaignId);
    const invitations = await this.prisma.invitation.findMany({
      where: { campaignId },
      orderBy: { createdAt: 'desc' },
      include: { campaign: true, participant: true },
    });
    return invitations.map(serialize);
  }

  /** Load an invitation by token, lazily expiring stale ones. */
  private async findByToken(token: string): Promise<InvitationWithCampaign> {
    const invitation = await this.prisma.invitation.findUnique({
      where: { token },
      include: { campaign: true, participant: true },
    });
    if (!invitation) throw new NotFoundException('Invalid invitation token');

    if (invitation.status === InvitationStatus.PENDING && invitation.expiresAt < new Date()) {
      await this.prisma.invitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.EXPIRED },
      });
      invitation.status = InvitationStatus.EXPIRED;
    }
    if (invitation.status === InvitationStatus.EXPIRED) {
      throw new GoneException('This invitation has expired');
    }
    if (invitation.status === InvitationStatus.ACCEPTED) {
      throw new ConflictException('This invitation has already been accepted');
    }
    return invitation;
  }

  /**
   * Public token validation for the accept page: returns campaign and
   * invited-email info so the frontend can prompt login/register.
   */
  async preview(token: string) {
    const invitation = await this.findByToken(token);
    return {
      token,
      campaignId: invitation.campaignId,
      campaignName: invitation.campaign.name,
      campaignDescription: invitation.campaign.description,
      platform: invitation.campaign.platform,
      invitedEmail: invitation.invitedEmail,
      expiresAt: invitation.expiresAt,
    };
  }

  /**
   * Accept as the authenticated influencer. The account email must match
   * the invited email. Creates the CampaignParticipant.
   */
  async accept(user: SafeUser, token: string) {
    const invitation = await this.findByToken(token);

    if (user.role !== UserRole.INFLUENCER) {
      throw new ForbiddenException('Only influencer accounts can accept invitations');
    }
    if (user.email !== invitation.invitedEmail) {
      throw new ForbiddenException(
        'This invitation was sent to a different email address',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const participant = await tx.campaignParticipant.create({
        data: {
          campaignId: invitation.campaignId,
          userId: user.id,
          invitationId: invitation.id,
        },
      });
      await tx.invitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.ACCEPTED, acceptedAt: new Date() },
      });
      return {
        campaignId: participant.campaignId,
        participantId: participant.id,
        campaignName: invitation.campaign.name,
      };
    });
  }
}
