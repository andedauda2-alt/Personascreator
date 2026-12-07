import { Module } from '@nestjs/common';
import { CampaignsModule } from '../campaigns/campaigns.module';
import {
  CampaignInvitationsController,
  InvitationsController,
} from './invitations.controller';
import { InvitationsService } from './invitations.service';
import { MailService } from './mail.service';

/** InvitationsModule — create and accept campaign invitations (Phase 3). */
@Module({
  imports: [CampaignsModule],
  controllers: [CampaignInvitationsController, InvitationsController],
  providers: [InvitationsService, MailService],
})
export class InvitationsModule {}
