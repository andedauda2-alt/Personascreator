import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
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
  @IsUrl({ require_tld: true, require_protocol: true }, { each: true })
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
