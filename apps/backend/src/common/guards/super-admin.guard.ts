import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import type { SafeUser } from '../../auth/auth.service';

/**
 * SuperAdminGuard — only allows requests from SUPER_ADMIN users.
 *
 * Always compose AFTER JwtAuthGuard so that req.user is already populated:
 *   @UseGuards(JwtAuthGuard, SuperAdminGuard)
 *
 * Returns 403 (not 401) when the user is authenticated but not a super admin,
 * to avoid leaking information about the admin surface existence.
 */
@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user: SafeUser | undefined = request.user;

    if (!user || user.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Access restricted to super administrators');
    }
    return true;
  }
}
