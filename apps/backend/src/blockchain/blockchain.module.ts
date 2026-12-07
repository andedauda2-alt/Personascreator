import { Module } from '@nestjs/common';
import { BlockchainService } from './blockchain.service';

/** BlockchainModule — hash computation and Sepolia registry writes (Phase 6). */
@Module({
  providers: [BlockchainService],
  exports: [BlockchainService],
})
export class BlockchainModule {}
