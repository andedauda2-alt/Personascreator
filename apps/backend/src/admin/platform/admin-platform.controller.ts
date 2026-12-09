import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { AdminPlatformService } from './admin-platform.service';

/**
 * AdminPlatformController — platform-wide statistics.
 *
 * GET /api/v1/admin/platform/stats — dashboard snapshot
 */
@Controller('admin/platform')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminPlatformController {
  constructor(private readonly platform: AdminPlatformService) {}

  @Get('stats')
  async getStats() {
    return this.platform.getStats();
  }
}
