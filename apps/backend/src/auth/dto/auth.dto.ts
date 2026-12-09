import {
  IsEmail,
  IsEnum,
  IsNotIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Matches,
} from 'class-validator';
import { UserRole } from '@prisma/client';

/** Roles that may be used in the public registration form. */
const PUBLIC_ROLES: UserRole[] = [UserRole.BRAND, UserRole.INFLUENCER];

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(8, 128)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'Password must contain at least one letter and one number',
  })
  password!: string;

  @IsString()
  @Length(1, 100)
  name!: string;

  @IsEnum(UserRole)
  @IsNotIn([UserRole.SUPER_ADMIN], {
    message: 'Invalid role',
  })
  role!: UserRole;

  @IsOptional()
  @IsString()
  @Length(1, 20)
  handle?: string;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  companyName?: string;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  bio?: string;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(1, 128)
  password!: string;
}
