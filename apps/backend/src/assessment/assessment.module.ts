import { Module } from '@nestjs/common';
import { CampaignsModule } from '../campaigns/campaigns.module';
import { SubmissionsModule } from '../submissions/submissions.module';
import { AssessmentController } from './assessment.controller';
import { AssessmentService } from './assessment.service';

/** AssessmentModule — metric comparison, flags, persisted results (Phase 5). */
@Module({
  imports: [CampaignsModule, SubmissionsModule],
  controllers: [AssessmentController],
  providers: [AssessmentService],
  exports: [AssessmentService],
})
export class AssessmentModule {}
