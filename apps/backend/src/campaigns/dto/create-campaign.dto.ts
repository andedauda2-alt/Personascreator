import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  CampaignPlatform,
  TargetMetric,
  TargetOperator,
} from '@prisma/client';

export class TargetDto {
  @IsEnum(TargetMetric)
  metricName!: TargetMetric;

  @IsEnum(TargetOperator)
  operator!: TargetOperator;

  @IsNumber()
  @Min(0)
  @Max(1_000_000_000_000)
  targetValue!: number;
}

export class CreateCampaignDto {
  @IsString()
  @Length(1, 120)
  name!: string;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;

  @IsEnum(CampaignPlatform)
  platform!: CampaignPlatform;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsNumber()
  @Min(0)
  @Max(1_000_000_000_000)
  budget!: number;

  @IsOptional()
  @IsString()
  @Length(1, 8)
  currency?: string;

  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => TargetDto)
  targets!: TargetDto[];
}
