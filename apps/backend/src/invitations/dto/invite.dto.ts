import { IsEmail, IsOptional, IsString, Length } from 'class-validator';

export class CreateInvitationDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  message?: string;
}

export class AcceptInvitationDto {
  @IsString()
  @Length(10, 200)
  token!: string;
}
