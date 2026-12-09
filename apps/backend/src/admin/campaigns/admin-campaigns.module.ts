import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { AdminCampaignsController } from './admin-campaigns.controller';
import { AdminCampaignsService } from './admin-campaigns.service';

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [AdminCampaignsController],
  providers: [AdminCampaignsService],
})
export class AdminCampaignsModule {}
