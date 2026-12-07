import { Body, Controller, Ip, Post } from '@nestjs/common';
import { IsObject } from 'class-validator';
import { VerificationService } from './verification.service';

class CheckReportDto {
  @IsObject()
  report!: Record<string, unknown>;
}

/** Public endpoint — no authentication (spec.md §5.7). */
@Controller('verification')
export class VerificationController {
  constructor(private readonly verification: VerificationService) {}

  @Post('check')
  async check(@Body() dto: CheckReportDto, @Ip() ip: string) {
    return this.verification.check(dto.report, ip);
  }
}
