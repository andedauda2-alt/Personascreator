import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { InvitationsModule } from './invitations/invitations.module';
import { SubmissionsModule } from './submissions/submissions.module';
import { EvidenceModule } from './evidence/evidence.module';
import { AssessmentModule } from './assessment/assessment.module';
import { ReportsModule } from './reports/reports.module';
import { BlockchainModule } from './blockchain/blockchain.module';
import { VerificationModule } from './verification/verification.module';

/**
 * AppModule — root NestJS module.
 *
 * PrismaModule is @Global and provides PrismaService to all modules.
 * All feature modules are stubs in Phase 1; they will be filled in
 * during Phases 2–7.
 */
@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    UsersModule,
    AuthModule,
    CampaignsModule,
    InvitationsModule,
    SubmissionsModule,
    EvidenceModule,
    AssessmentModule,
    ReportsModule,
    BlockchainModule,
    VerificationModule,
  ],
})
export class AppModule {}
