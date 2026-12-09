/**
 * admin-users.dto.spec.ts
 *
 * Validates the class-validator decorators on:
 *   - ListUsersQueryDto  — role filter blocks SUPER_ADMIN
 *   - SuspendUserDto     — reason is required, non-empty, min 3 chars
 */

import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UserRole } from '@prisma/client';
import { ListUsersQueryDto, SuspendUserDto } from './admin-users.dto';

// ─── ListUsersQueryDto ────────────────────────────────────────────────────────

describe('ListUsersQueryDto — role filter', () => {
  it('passes when no role is provided', async () => {
    const dto = plainToInstance(ListUsersQueryDto, {});
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'role')).toHaveLength(0);
  });

  it('passes when role is BRAND', async () => {
    const dto = plainToInstance(ListUsersQueryDto, { role: UserRole.BRAND });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'role')).toHaveLength(0);
  });

  it('passes when role is INFLUENCER', async () => {
    const dto = plainToInstance(ListUsersQueryDto, { role: UserRole.INFLUENCER });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'role')).toHaveLength(0);
  });

  it('fails when role is SUPER_ADMIN', async () => {
    const dto = plainToInstance(ListUsersQueryDto, { role: UserRole.SUPER_ADMIN });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'role')).toBe(true);
  });

  it('fails when role is an arbitrary string', async () => {
    const dto = plainToInstance(ListUsersQueryDto, { role: 'HACKER' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'role')).toBe(true);
  });

  it('passes with valid pagination params', async () => {
    const dto = plainToInstance(ListUsersQueryDto, { page: 2, limit: 50 });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('fails when limit exceeds 100', async () => {
    const dto = plainToInstance(ListUsersQueryDto, { limit: 101 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('fails when page is 0', async () => {
    const dto = plainToInstance(ListUsersQueryDto, { page: 0 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'page')).toBe(true);
  });
});

// ─── SuspendUserDto ───────────────────────────────────────────────────────────

describe('SuspendUserDto — reason validation', () => {
  it('passes for a valid reason', async () => {
    const dto = plainToInstance(SuspendUserDto, { reason: 'Spam account detected' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('fails when reason is missing', async () => {
    const dto = plainToInstance(SuspendUserDto, {});
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reason')).toBe(true);
  });

  it('fails when reason is an empty string', async () => {
    const dto = plainToInstance(SuspendUserDto, { reason: '' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reason')).toBe(true);
  });

  it('fails when reason is whitespace only', async () => {
    const dto = plainToInstance(SuspendUserDto, { reason: '   ' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reason')).toBe(true);
  });

  it('fails when reason is fewer than 3 characters', async () => {
    const dto = plainToInstance(SuspendUserDto, { reason: 'ab' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reason')).toBe(true);
  });

  it('fails when reason exceeds 500 characters', async () => {
    const dto = plainToInstance(SuspendUserDto, { reason: 'a'.repeat(501) });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reason')).toBe(true);
  });

  it('passes when reason is exactly 500 characters', async () => {
    const dto = plainToInstance(SuspendUserDto, { reason: 'a'.repeat(500) });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
