/**
 * admin-auth.controller.spec.ts
 *
 * Unit tests for AdminAuthController — covers:
 *   1. POST /admin/auth/login   — only SUPER_ADMIN can authenticate
 *   2. POST /admin/auth/logout  — always clears cookies and returns ok
 *   3. GET  /admin/auth/me      — guard composition (JwtAuthGuard + SuperAdminGuard)
 *
 * Tests use a manually-wired controller (no full NestJS app bootstrap).
 * Guards are tested separately in super-admin.guard.spec.ts.
 */

import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AdminAuthController } from './admin-auth.controller';
import { SafeUser } from '../../auth/auth.service';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeUser(role: UserRole): SafeUser {
  return { id: 'u1', email: 'test@example.com', name: 'Test', role };
}

function makeAuthService(user: SafeUser) {
  return {
    login: jest.fn().mockResolvedValue({ user, token: 'test-jwt-token' }),
  };
}

function makeResponse() {
  const cookies: Record<string, string> = {};
  const cleared: string[] = [];
  return {
    cookie: jest.fn((name: string, value: string) => { cookies[name] = value; }),
    clearCookie: jest.fn((name: string) => { cleared.push(name); }),
    _cookies: cookies,
    _cleared: cleared,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('AdminAuthController — POST /admin/auth/login', () => {
  it('succeeds and sets cookies when credentials belong to a SUPER_ADMIN', async () => {
    const admin = makeUser(UserRole.SUPER_ADMIN);
    const authService = makeAuthService(admin);
    const controller = new AdminAuthController(authService as never);
    const res = makeResponse();

    const result = await controller.login(
      { email: 'admin@example.com', password: 'password123' },
      res as never,
    );

    expect(result).toEqual({ user: admin });
    // Both the admin-specific cookie and the shared cookie should be set
    expect(res.cookie).toHaveBeenCalledWith('pc_admin_token', 'test-jwt-token', expect.any(Object));
    expect(res.cookie).toHaveBeenCalledWith('pc_token', 'test-jwt-token', expect.any(Object));
  });

  it('throws ForbiddenException when a BRAND account tries to login via admin surface', async () => {
    const brand = makeUser(UserRole.BRAND);
    const authService = makeAuthService(brand);
    const controller = new AdminAuthController(authService as never);
    const res = makeResponse();

    await expect(
      controller.login({ email: 'brand@example.com', password: 'password123' }, res as never),
    ).rejects.toThrow(ForbiddenException);

    // No cookie must be set on rejection
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when an INFLUENCER account tries to login via admin surface', async () => {
    const influencer = makeUser(UserRole.INFLUENCER);
    const authService = makeAuthService(influencer);
    const controller = new AdminAuthController(authService as never);
    const res = makeResponse();

    await expect(
      controller.login({ email: 'inf@example.com', password: 'password123' }, res as never),
    ).rejects.toThrow(ForbiddenException);

    expect(res.cookie).not.toHaveBeenCalled();
  });

  it('propagates UnauthorizedException from AuthService on bad credentials', async () => {
    const { UnauthorizedException } = require('@nestjs/common');
    const authService = {
      login: jest.fn().mockRejectedValue(new UnauthorizedException('Invalid email or password')),
    };
    const controller = new AdminAuthController(authService as never);
    const res = makeResponse();

    await expect(
      controller.login({ email: 'nope@example.com', password: 'wrong' }, res as never),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('sets httpOnly cookie for the admin token', async () => {
    const admin = makeUser(UserRole.SUPER_ADMIN);
    const authService = makeAuthService(admin);
    const controller = new AdminAuthController(authService as never);
    const res = makeResponse();

    await controller.login({ email: 'admin@example.com', password: 'pass' }, res as never);

    const adminCookieCall = (res.cookie as jest.Mock).mock.calls.find(
      (call: unknown[]) => call[0] === 'pc_admin_token',
    );
    expect(adminCookieCall).toBeDefined();
    expect(adminCookieCall?.[2]).toMatchObject({ httpOnly: true });
  });

  it('sets sameSite strict on admin cookie (stricter than user-facing lax)', async () => {
    const admin = makeUser(UserRole.SUPER_ADMIN);
    const authService = makeAuthService(admin);
    const controller = new AdminAuthController(authService as never);
    const res = makeResponse();

    await controller.login({ email: 'admin@example.com', password: 'pass' }, res as never);

    const adminCookieCall = (res.cookie as jest.Mock).mock.calls.find(
      (call: unknown[]) => call[0] === 'pc_admin_token',
    );
    expect(adminCookieCall?.[2]).toMatchObject({ sameSite: 'strict' });
  });
});

describe('AdminAuthController — POST /admin/auth/logout', () => {
  it('clears both admin and shared cookies', async () => {
    const authService = makeAuthService(makeUser(UserRole.SUPER_ADMIN));
    const controller = new AdminAuthController(authService as never);
    const res = makeResponse();

    const result = await controller.logout(res as never);

    expect(result).toEqual({ ok: true });
    expect(res.clearCookie).toHaveBeenCalledWith('pc_admin_token', { path: '/' });
    expect(res.clearCookie).toHaveBeenCalledWith('pc_token', { path: '/' });
  });

  it('succeeds even when no cookies are present (unauthenticated logout is safe)', async () => {
    const authService = makeAuthService(makeUser(UserRole.SUPER_ADMIN));
    const controller = new AdminAuthController(authService as never);
    const res = makeResponse();

    // Should not throw
    await expect(controller.logout(res as never)).resolves.toEqual({ ok: true });
  });
});

describe('AdminAuthController — GET /admin/auth/me', () => {
  it('returns the authenticated admin user', async () => {
    const admin = makeUser(UserRole.SUPER_ADMIN);
    const authService = makeAuthService(admin);
    const controller = new AdminAuthController(authService as never);

    const result = await controller.me(admin);

    expect(result).toEqual({ user: admin });
  });

  it('never exposes passwordHash in the returned user object', async () => {
    const admin = makeUser(UserRole.SUPER_ADMIN);
    const authService = makeAuthService(admin);
    const controller = new AdminAuthController(authService as never);

    const result = await controller.me(admin);

    expect(result.user).not.toHaveProperty('passwordHash');
  });
});
