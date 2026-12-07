import { Module } from '@nestjs/common';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

/** ReportsModule — canonical report assembly, hashing, chain recording (Phase 6). */
@Module({
  imports: [BlockchainModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
