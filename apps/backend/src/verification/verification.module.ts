import { Module } from '@nestjs/common';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { ReportsModule } from '../reports/reports.module';
import { VerificationController } from './verification.controller';
import { VerificationService } from './verification.service';

/** VerificationModule — public hash check against on-chain records (Phase 7). */
@Module({
  imports: [BlockchainModule, ReportsModule],
  controllers: [VerificationController],
  providers: [VerificationService],
})
export class VerificationModule {}
