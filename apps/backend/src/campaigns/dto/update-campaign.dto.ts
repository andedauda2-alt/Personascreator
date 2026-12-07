import { IsEnum, IsNumber, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { CampaignPlatform } from '@prisma/client';
import { TargetDto } from './create-campaign.dto';

/** PATCH /campaigns/:id — allowed only while status is DRAFT. */
export class UpdateCampaignDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;

  @IsOptional()
  @IsEnum(CampaignPlatform)
  platform?: CampaignPlatform;

  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsString()
  endDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1_000_000_000_000)
  budget?: number;

  @IsOptional()
  @IsString()
  @Length(1, 8)
  currency?: string;

  /** Replaces the full target set. Only valid in DRAFT. */
  @IsOptional()
  targets?: TargetDto[];
}
