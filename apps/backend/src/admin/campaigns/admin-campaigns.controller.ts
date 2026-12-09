import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { CurrentUser } from '../../auth/current-user.decorator';
import { SafeUser } from '../../auth/auth.service';
import { AdminCampaignsService } from './admin-campaigns.service';
import { ListCampaignsQueryDto, ModerateCampaignDto } from './dto/admin-campaigns.dto';

/**
 * AdminCampaignsController — platform-wide campaign management.
 *
 * All routes require SUPER_ADMIN authentication.
 *
 * GET  /api/v1/admin/campaigns              — paginated list (filterable by status/search)
 * GET  /api/v1/admin/campaigns/:id          — single campaign with full detail
 * POST /api/v1/admin/campaigns/:id/moderate — force-set campaign status with reason
 */
@Controller('admin/campaigns')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminCampaignsController {
  constructor(private readonly adminCampaigns: AdminCampaignsService) {}

  @Get()
  async listCampaigns(@Query() query: ListCampaignsQueryDto) {
    return this.adminCampaigns.listCampaigns(query);
  }

  @Get(':id')
  async getCampaign(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminCampaigns.getCampaign(id);
  }

  @Post(':id/moderate')
  @HttpCode(200)
  async moderateCampaign(
    @CurrentUser() admin: SafeUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ModerateCampaignDto,
    @Req() req: Request,
  ) {
    return this.adminCampaigns.moderateCampaign(admin, id, dto, req.ip);
  }
}
