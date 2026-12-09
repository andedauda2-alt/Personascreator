import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { AdminPlatformController } from './admin-platform.controller';
import { AdminPlatformService } from './admin-platform.service';

@Module({
  imports: [AuthModule],
  controllers: [AdminPlatformController],
  providers: [AdminPlatformService],
})
export class AdminPlatformModule {}
