import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class MetricValueDto {
  @IsString()
  @Length(1, 40)
  metricName!: string;

  @IsNumber()
  @Min(0)
  value!: number;
}

export class CreateSubmissionDto {
  @IsUUID()
  campaignId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 500, { each: true })
  postUrls!: string[];

  @IsArray()
  @ArrayMaxSize(15)
  @ValidateNested({ each: true })
  @Type(() => MetricValueDto)
  metrics!: MetricValueDto[];

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  notes?: string;
}
