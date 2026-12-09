/**
 * super-admin.guard.spec.ts
 *
 * Unit tests for SuperAdminGuard — covers:
 *   1. SUPER_ADMIN role is allowed through
 *   2. BRAND role is rejected with ForbiddenException
 *   3. INFLUENCER role is rejected with ForbiddenException
 *   4. Unauthenticated request (no req.user) is rejected with ForbiddenException
 *   5. ForbiddenException (not UnauthorizedException) is thrown for authenticated non-admins
 */

import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { SuperAdminGuard } from './super-admin.guard';
import { SafeUser } from '../../auth/auth.service';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeContext(user: SafeUser | undefined) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as never;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('SuperAdminGuard', () => {
  const guard = new SuperAdminGuard();

  it('allows a SUPER_ADMIN user through', () => {
    const ctx = makeContext({ id: 'u1', email: 'admin@example.com', name: 'Admin', role: UserRole.SUPER_ADMIN });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('throws ForbiddenException for a BRAND user', () => {
    const ctx = makeContext({ id: 'u2', email: 'brand@example.com', name: 'Brand', role: UserRole.BRAND });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('throws ForbiddenException for an INFLUENCER user', () => {
    const ctx = makeContext({ id: 'u3', email: 'inf@example.com', name: 'Inf', role: UserRole.INFLUENCER });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('throws ForbiddenException (not UnauthorizedException) for no user', () => {
    const ctx = makeContext(undefined);
    // Must be 403, not 401 — avoids leaking that an admin surface exists
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('error message does not reveal implementation details', () => {
    const ctx = makeContext({ id: 'u4', email: 'brand@example.com', name: 'Brand', role: UserRole.BRAND });
    try {
      guard.canActivate(ctx);
    } catch (e) {
      expect((e as ForbiddenException).message).toBe('Access restricted to super administrators');
    }
  });
});
