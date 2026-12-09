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
  NotEquals,
} from 'class-validator';
import { Type } from 'class-transformer';
import { UserRole } from '@prisma/client';

export class ListUsersQueryDto {
  /**
   * FIX (issue #1): role filter only accepts BRAND or INFLUENCER.
   * SUPER_ADMIN is excluded at the DTO layer as well as the service layer.
   */
  @IsOptional()
  @IsEnum(UserRole)
  @NotEquals(UserRole.SUPER_ADMIN, { message: 'Cannot filter by SUPER_ADMIN role' })
  role?: UserRole;

  @IsOptional()
  @IsString()
  search?: string;

  /** 1-based page number */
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

export class SuspendUserDto {
  // FIX (issue #8): require a non-empty, non-whitespace reason string.
  @IsString()
  @IsNotEmpty({ message: 'A suspension reason is required' })
  @Matches(/\S/, { message: 'Suspension reason cannot be blank' })
  @MinLength(3, { message: 'Suspension reason must be at least 3 characters' })
  @MaxLength(500)
  reason!: string;
}
