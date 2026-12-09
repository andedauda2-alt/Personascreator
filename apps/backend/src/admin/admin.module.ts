import { Module } from '@nestjs/common';
import { AdminAuthModule } from './auth/admin-auth.module';
import { AdminUsersModule } from './users/admin-users.module';
import { AdminCampaignsModule } from './campaigns/admin-campaigns.module';
import { AdminPlatformModule } from './platform/admin-platform.module';
import { AuditModule } from './audit/audit.module';

/**
 * AdminModule — root module for the entire SUPER_ADMIN backend surface.
 *
 * Registers four independent sub-modules, each with their own controller,
 * service, and guard composition. No cross-dependency between admin modules
 * except the shared AuditModule (exported by AuditModule and imported where needed).
 *
 * All routes are prefixed /api/v1/admin/* by the controllers.
 */
@Module({
  imports: [
    AdminAuthModule,
    AdminUsersModule,
    AdminCampaignsModule,
    AdminPlatformModule,
    AuditModule,
  ],
})
export class AdminModule {}
