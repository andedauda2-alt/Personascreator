import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { AuditService } from './audit.service';
import { AuditLogQueryDto } from './dto/audit-query.dto';

/**
 * AuditController — read-only audit log access for super admins.
 *
 * GET /api/v1/admin/audit — paginated audit log, filterable by adminId or action
 */
@Controller('admin/audit')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  async getAuditLog(@Query() query: AuditLogQueryDto) {
    return this.audit.findAll({
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      adminId: query.adminId,
      action: query.action,
    });
  }
}
