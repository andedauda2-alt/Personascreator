import {
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
} from 'class-validator';
import { CampaignPlatform } from '@prisma/client';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  name?: string;

  // Brand profile fields
  @IsOptional()
  @IsString()
  @Length(1, 100)
  companyName?: string;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  industry?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  website?: string;

  // Influencer profile fields
  @IsOptional()
  @IsString()
  @Length(2, 30)
  handle?: string;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  bio?: string;

  @IsOptional()
  @IsEnum(CampaignPlatform)
  primaryPlatform?: CampaignPlatform;
}

export class ChangePasswordDto {
  @IsString()
  @Length(1, 128)
  currentPassword!: string;

  @IsString()
  @Length(8, 128)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'New password must contain at least one letter and one number',
  })
  newPassword!: string;
}
