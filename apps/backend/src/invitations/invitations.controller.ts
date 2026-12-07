import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { SafeUser } from '../auth/auth.service';
import { InvitationsService } from './invitations.service';
import { CreateInvitationDto, AcceptInvitationDto } from './dto/invite.dto';

/** Routes nested under /campaigns/:campaignId/invitations — brand owner only. */
@Controller('campaigns/:campaignId/invitations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CampaignInvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Post()
  @Roles(UserRole.BRAND)
  async create(
    @CurrentUser() user: SafeUser,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitations.create(user, campaignId, dto.email);
  }

  @Get()
  @Roles(UserRole.BRAND)
  async list(
    @CurrentUser() user: SafeUser,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    return this.invitations.listForCampaign(user, campaignId);
  }
}

@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  /** Public: validate a token, show invitation info. */
  @Get('accept')
  async preview(@Query('token') token: string) {
    if (!token) {
      throw new BadRequestException('token is required');
    }
    return this.invitationsService.preview(token);
  }

  /** Authenticated influencer accepts the invitation. */
  @Post('accept')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INFLUENCER)
  async accept(
    @CurrentUser() user: SafeUser,
    @Body() dto: AcceptInvitationDto,
  ) {
    return this.invitationsService.accept(user, dto.token);
  }
}
