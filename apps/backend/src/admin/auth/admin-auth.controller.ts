import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Post,
  Res,
  UseGuards,
  Get,
} from '@nestjs/common';
import { Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { AuthService, SafeUser } from '../../auth/auth.service';
import { LoginDto } from '../../auth/dto/auth.dto';
import { AUTH_COOKIE } from '../../auth/jwt.strategy';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { CurrentUser } from '../../auth/current-user.decorator';

/** Cookie max-age mirrors the standard auth cookie (7 days). */
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_AUTH_COOKIE = 'pc_admin_token';

/** Stricter rate limit for the admin login surface. */
const ADMIN_THROTTLE = { default: { ttl: 60_000, limit: 5 } } as const;

function setAdminCookie(res: Response, token: string) {
  res.cookie(ADMIN_AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',   // stricter than the user-facing lax
    secure: process.env.NODE_ENV === 'production',
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/',
  });
}

/**
 * AdminAuthController — authentication surface for SUPER_ADMIN accounts.
 *
 * Routes:
 *   POST /api/v1/admin/auth/login   — credentials → admin JWT cookie
 *   POST /api/v1/admin/auth/logout  — clears admin cookie
 *   GET  /api/v1/admin/auth/me      — returns authenticated admin identity
 *
 * No registration endpoint: super admin accounts are created via the
 * seed script (prisma/seed-admin.ts) or by another super admin.
 */
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @Throttle(ADMIN_THROTTLE)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: SafeUser }> {
    const { user, token } = await this.auth.login(dto.email, dto.password);

    // Reject non-super-admin credentials at the admin login surface.
    if (user.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('This endpoint is restricted to super administrators');
    }

    setAdminCookie(res, token);
    // Also set the shared cookie so JwtStrategy can read it on subsequent requests.
    res.cookie(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: COOKIE_MAX_AGE_MS,
      path: '/',
    });

    return { user };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    res.clearCookie(ADMIN_AUTH_COOKIE, { path: '/' });
    res.clearCookie(AUTH_COOKIE, { path: '/' });
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  async me(@CurrentUser() user: SafeUser): Promise<{ user: SafeUser }> {
    return { user };
  }
}
