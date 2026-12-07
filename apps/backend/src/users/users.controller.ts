import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SafeUser } from '../auth/auth.service';
import { UsersService } from './users.service';
import { UpdateProfileDto, ChangePasswordDto } from './dto/update-profile.dto';

/**
 * UsersController — authenticated user profile endpoints.
 * All routes require a valid JWT; the user record is addressed
 * via the token payload (req.user), never via a client-supplied id.
 */
@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** GET /api/v1/users/me — user with brand/influencer profile */
  @Get('me')
  async me(@CurrentUser() user: SafeUser) {
    const profile = await this.users.getProfile(user.id);
    return { user: profile };
  }

  /** PATCH /api/v1/users/me — update name and role-specific profile fields */
  @Patch('me')
  async updateMe(@CurrentUser() user: SafeUser, @Body() dto: UpdateProfileDto) {
    const profile = await this.users.updateProfile(user.id, dto);
    return { user: profile };
  }

  /** POST /api/v1/users/me/password — alias (some clients send POST) */
  @Post('me/password')
  @HttpCode(200)
  async changePasswordPost(@CurrentUser() user: SafeUser, @Body() dto: ChangePasswordDto) {
    await this.users.changePassword(user.id, dto.currentPassword, dto.newPassword);
    return { ok: true };
  }
}
