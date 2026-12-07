import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import type { SafeUser } from '../auth/auth.service';
import { AssessmentService } from './assessment.service';

/**
 * AssessmentController — nested under /campaigns/:id.
 * POST /assess  runs and persists the assessment (brand owner).
 * GET  /assessment returns the stored rows (brand owner).
 */
@Controller('campaigns/:campaignId')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AssessmentController {
  constructor(private readonly assessment: AssessmentService) {}

  @Post('assess')
  @Roles(UserRole.BRAND)
  async assess(
    @CurrentUser() user: SafeUser,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    return this.assessment.assessAndPersist(user, campaignId);
  }

  @Get('assessment')
  @Roles(UserRole.BRAND)
  async getStored(
    @CurrentUser() user: SafeUser,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    return this.assessment.getStored(user, campaignId);
  }
}
