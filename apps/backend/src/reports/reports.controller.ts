import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import type { SafeUser } from '../auth/auth.service';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** POST /reports/finalize/:campaignId — brand owner only. */
  @Post('finalize/:campaignId')
  @Roles(UserRole.BRAND)
  async finalize(
    @CurrentUser() user: SafeUser,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    return this.reports.finalize(user, campaignId);
  }

  /** GET /reports/campaign/:campaignId — report for a campaign. */
  @Get('campaign/:campaignId')
  async byCampaign(
    @CurrentUser() user: SafeUser,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    return this.reports.getByCampaign(user, campaignId);
  }

  @Get(':id')
  async get(@CurrentUser() user: SafeUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.get(user, id);
  }

  /** GET /reports/:id/download — the canonical JSON document. */
  @Get(':id/download')
  async download(
    @CurrentUser() user: SafeUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const report = await this.reports.get(user, id);
    const json = JSON.stringify(report.reportJson, null, 2);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="report-${report.campaignId}.json"`,
    );
    res.send(json);
  }
}
