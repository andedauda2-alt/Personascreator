import { IsEnum } from 'class-validator';
import { CampaignStatus } from '@prisma/client';

export class UpdateStatusDto {
  @IsEnum(CampaignStatus)
  status!: CampaignStatus;
}
