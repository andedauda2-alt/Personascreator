import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CampaignStatus } from '@prisma/client';

export class ListCampaignsQueryDto {
  @IsOptional()
  @IsEnum(CampaignStatus)
  status?: CampaignStatus;

  /** Filter by owner (brand) name or campaign name */
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class ModerateCampaignDto {
  @IsEnum(CampaignStatus)
  status!: CampaignStatus;

  // FIX: require a non-empty, non-whitespace moderation reason.
  @IsString()
  @IsNotEmpty({ message: 'A moderation reason is required' })
  @Matches(/\S/, { message: 'Moderation reason cannot be blank' })
  @MinLength(3, { message: 'Moderation reason must be at least 3 characters' })
  @MaxLength(500)
  reason!: string;
}
