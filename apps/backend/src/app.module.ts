import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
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
import { AdminModule } from './admin/admin.module';

/**
 * AppModule — root NestJS module.
 *
 * PrismaModule is @Global and provides PrismaService to all modules.
 *
 * ThrottlerModule is registered globally:
 *   - default: 100 requests per 60 s (comfortable for normal API use)
 *   - auth routes apply a stricter @Throttle override (10 req / 60 s)
 */
@Module({
  imports: [
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,  // ms
        limit: 100,
      },
    ]),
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
    AdminModule,
  ],
  providers: [
    // Apply ThrottlerGuard globally via DI so it can access ThrottlerStorage
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
