/**
 * admin-campaigns.dto.spec.ts
 *
 * Validates the class-validator decorators on:
 *   - ListCampaignsQueryDto — status filter, pagination bounds
 *   - ModerateCampaignDto   — status required/valid, reason non-empty
 */

import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CampaignStatus } from '@prisma/client';
import { ListCampaignsQueryDto, ModerateCampaignDto } from './admin-campaigns.dto';

// ─── ListCampaignsQueryDto ────────────────────────────────────────────────────

describe('ListCampaignsQueryDto — status filter and pagination', () => {
  it('passes with no filters (all optional)', async () => {
    const dto = plainToInstance(ListCampaignsQueryDto, {});
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('passes for every valid CampaignStatus value', async () => {
    for (const status of Object.values(CampaignStatus)) {
      const dto = plainToInstance(ListCampaignsQueryDto, { status });
      const errors = await validate(dto);
      expect(errors.filter((e) => e.property === 'status')).toHaveLength(0);
    }
  });

  it('fails when status is an invalid string', async () => {
    const dto = plainToInstance(ListCampaignsQueryDto, { status: 'INVALID_STATUS' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });

  it('fails when limit exceeds 100', async () => {
    const dto = plainToInstance(ListCampaignsQueryDto, { limit: 101 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('fails when page is 0', async () => {
    const dto = plainToInstance(ListCampaignsQueryDto, { page: 0 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'page')).toBe(true);
  });

  it('passes with valid pagination params', async () => {
    const dto = plainToInstance(ListCampaignsQueryDto, { page: 1, limit: 100 });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});

// ─── ModerateCampaignDto ──────────────────────────────────────────────────────

describe('ModerateCampaignDto — status and reason validation', () => {
  it('passes for a valid status and reason', async () => {
    const dto = plainToInstance(ModerateCampaignDto, {
      status: CampaignStatus.ACTIVE,
      reason: 'Reviewed and approved',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('fails when status is missing', async () => {
    const dto = plainToInstance(ModerateCampaignDto, { reason: 'Some reason' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });

  it('fails when status is an invalid string', async () => {
    const dto = plainToInstance(ModerateCampaignDto, { status: 'PUBLISHED', reason: 'Some reason' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });

  it('fails when reason is missing', async () => {
    const dto = plainToInstance(ModerateCampaignDto, { status: CampaignStatus.ACTIVE });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reason')).toBe(true);
  });

  it('fails when reason is an empty string', async () => {
    const dto = plainToInstance(ModerateCampaignDto, { status: CampaignStatus.ACTIVE, reason: '' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reason')).toBe(true);
  });

  it('fails when reason is whitespace only', async () => {
    const dto = plainToInstance(ModerateCampaignDto, { status: CampaignStatus.DRAFT, reason: '   ' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reason')).toBe(true);
  });

  it('fails when reason is fewer than 3 characters', async () => {
    const dto = plainToInstance(ModerateCampaignDto, { status: CampaignStatus.ACTIVE, reason: 'ok' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reason')).toBe(true);
  });

  it('fails when reason exceeds 500 characters', async () => {
    const dto = plainToInstance(ModerateCampaignDto, {
      status: CampaignStatus.DRAFT,
      reason: 'x'.repeat(501),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reason')).toBe(true);
  });

  it('passes for all valid CampaignStatus values (admin can set any)', async () => {
    for (const status of Object.values(CampaignStatus)) {
      const dto = plainToInstance(ModerateCampaignDto, { status, reason: 'Policy review' });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    }
  });
});
