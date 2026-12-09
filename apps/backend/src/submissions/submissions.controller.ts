import {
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
import type { SafeUser } from '../auth/auth.service';
import { SubmissionsService } from './submissions.service';
import { CreateSubmissionDto } from './dto/create-submission.dto';

/**
 * SubmissionsController — role-aware access to submissions.
 * Influencer: own submissions. Brand: submissions on owned campaigns.
 */
@Controller('submissions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubmissionsController {
  constructor(private readonly submissions: SubmissionsService) {}

  @Post()
  @Roles(UserRole.INFLUENCER)
  async create(@CurrentUser() user: SafeUser, @Body() dto: CreateSubmissionDto) {
    return this.submissions.create(user, dto);
  }

  /**
   * GET /api/v1/submissions
   * Accepts optional query params:
   *   campaignId — filter by campaign UUID
   *   page       — 1-based page number (default: 1)
   *   limit      — items per page, 1–100 (default: 20)
   *
   * Returns { submissions, total, page, limit }
   * Existing callers that destructure { submissions } continue to work.
   */
  @Get()
  async list(
    @CurrentUser() user: SafeUser,
    @Query('campaignId') campaignId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.submissions.listForUser(user, campaignId, Number(page), Number(limit));
  }

  @Get(':id')
  async get(@CurrentUser() user: SafeUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.submissions.get(user, id);
  }
}
