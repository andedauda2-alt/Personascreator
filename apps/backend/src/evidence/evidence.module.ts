import { Module } from '@nestjs/common';
import {
  EvidenceController,
  SubmissionEvidenceController,
} from './evidence.controller';
import { EvidenceService } from './evidence.service';

/** EvidenceModule — file upload, storage, authenticated retrieval (Phase 4). */
@Module({
  controllers: [SubmissionEvidenceController, EvidenceController],
  providers: [EvidenceService],
  exports: [EvidenceService],
})
export class EvidenceModule {}
