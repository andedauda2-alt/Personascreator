/**
 * submissions.dto.spec.ts
 *
 * Tests for CreateSubmissionDto — specifically verifies that:
 *   1. Valid URLs pass validation
 *   2. Invalid / non-URL strings are rejected with a validation error
 *   3. An empty postUrls array is rejected
 */

import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateSubmissionDto } from './dto/create-submission.dto';

async function validateDto(plain: Record<string, unknown>) {
  const instance = plainToInstance(CreateSubmissionDto, plain);
  return validate(instance);
}

const VALID_CAMPAIGN_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const VALID_METRIC = { metricName: 'REACH', value: 50_000 };

describe('CreateSubmissionDto — postUrls validation', () => {
  it('passes for a valid HTTPS URL', async () => {
    const errors = await validateDto({
      campaignId: VALID_CAMPAIGN_ID,
      postUrls: ['https://www.instagram.com/p/abc123/'],
      metrics: [VALID_METRIC],
    });
    expect(errors).toHaveLength(0);
  });

  it('passes for multiple valid URLs', async () => {
    const errors = await validateDto({
      campaignId: VALID_CAMPAIGN_ID,
      postUrls: [
        'https://www.instagram.com/p/abc123/',
        'https://www.tiktok.com/@user/video/999',
      ],
      metrics: [VALID_METRIC],
    });
    expect(errors).toHaveLength(0);
  });

  it('fails when postUrls contains a plain string (not a URL)', async () => {
    const errors = await validateDto({
      campaignId: VALID_CAMPAIGN_ID,
      postUrls: ['not-a-url'],
      metrics: [VALID_METRIC],
    });
    expect(errors.some((e) => e.property === 'postUrls')).toBe(true);
  });

  it('fails when postUrls is empty', async () => {
    const errors = await validateDto({
      campaignId: VALID_CAMPAIGN_ID,
      postUrls: [],
      metrics: [VALID_METRIC],
    });
    expect(errors.some((e) => e.property === 'postUrls')).toBe(true);
  });

  it('fails when a postUrl has no protocol', async () => {
    const errors = await validateDto({
      campaignId: VALID_CAMPAIGN_ID,
      postUrls: ['www.instagram.com/p/abc'],
      metrics: [VALID_METRIC],
    });
    expect(errors.some((e) => e.property === 'postUrls')).toBe(true);
  });

  it('fails for an injection-looking string', async () => {
    const errors = await validateDto({
      campaignId: VALID_CAMPAIGN_ID,
      postUrls: ['javascript:alert(1)'],
      metrics: [VALID_METRIC],
    });
    // javascript: is not a valid protocol with require_tld + require_protocol enforcing http/https
    expect(errors.some((e) => e.property === 'postUrls')).toBe(true);
  });
});
