/**
 * seed-admin.spec.ts
 *
 * Tests for the seed-admin script behaviour — covers:
 *   1. Throws when ADMIN_PASSWORD env var is absent
 *   2. Throws when ADMIN_PASSWORD is fewer than 12 characters
 *   3. Throws when a non-SUPER_ADMIN user exists with the admin email
 *   4. Creates a new SUPER_ADMIN when no existing user found
 *   5. Updates (does not duplicate) an existing SUPER_ADMIN user
 *   6. Hashed password is never the plain-text password
 *   7. Idempotency: calling twice creates only one record
 *
 * Note: We replicate the core seed logic here and test it in isolation
 * (the seed script has no exports; this tests the same contract).
 */

import * as bcrypt from 'bcrypt';
import { UserRole } from '@prisma/client';

// ─── Seed logic under test ────────────────────────────────────────────────────
// Replicated from prisma/seed-admin.ts — keep in sync with any changes.

interface SeedUserRow {
  id: string;
  email: string;
  role: UserRole;
  passwordHash: string;
  isActive: boolean;
  name: string;
}

type SeedPrismaClient = {
  user: {
    findUnique: (args: { where: { email: string } }) => Promise<SeedUserRow | null>;
    create: (args: { data: Record<string, unknown> }) => Promise<SeedUserRow>;
    update: (args: { where: { email: string }; data: Record<string, unknown> }) => Promise<SeedUserRow>;
  };
};

async function runSeed(
  prisma: SeedPrismaClient,
  env: { ADMIN_EMAIL?: string; ADMIN_PASSWORD?: string; ADMIN_NAME?: string },
): Promise<{ created: boolean; email: string }> {
  const email = env.ADMIN_EMAIL ?? 'admin@personascreator.com';
  const password = env.ADMIN_PASSWORD;
  const name = env.ADMIN_NAME ?? 'Super Admin';

  if (!password) {
    throw new Error('ADMIN_PASSWORD environment variable is required.');
  }

  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters for a super admin account.');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    if (existing.role !== UserRole.SUPER_ADMIN) {
      throw new Error(
        `A user with email "${email}" already exists but has role "${existing.role}". ` +
          'Choose a different email for the super admin account.',
      );
    }
    await prisma.user.update({
      where: { email },
      data: { passwordHash, isActive: true, name },
    });
    return { created: false, email };
  } else {
    await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: UserRole.SUPER_ADMIN,
        isActive: true,
        isVerified: true,
      },
    });
    return { created: true, email };
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

function makePrisma(existingUser: SeedUserRow | null = null): SeedPrismaClient {
  const created: SeedUserRow[] = [];
  return {
    user: {
      findUnique: jest.fn().mockResolvedValue(existingUser),
      create: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => {
        const row = { id: 'new-id', ...data } as SeedUserRow;
        created.push(row);
        return Promise.resolve(row);
      }),
      update: jest.fn().mockResolvedValue({ id: 'existing-id', ...(existingUser ?? {}) } as SeedUserRow),
    },
  };
}

const VALID_ENV = { ADMIN_PASSWORD: 'SuperSecure@2026' };

describe('seed-admin — environment validation', () => {
  it('throws when ADMIN_PASSWORD is not set', async () => {
    const prisma = makePrisma();
    await expect(runSeed(prisma, {})).rejects.toThrow('ADMIN_PASSWORD environment variable is required');
  });

  it('throws when ADMIN_PASSWORD is fewer than 12 characters', async () => {
    const prisma = makePrisma();
    await expect(runSeed(prisma, { ADMIN_PASSWORD: 'Short1!' })).rejects.toThrow('at least 12 characters');
  });

  it('passes when ADMIN_PASSWORD is exactly 12 characters', async () => {
    const prisma = makePrisma();
    await expect(runSeed(prisma, { ADMIN_PASSWORD: 'Exactly12chr' })).resolves.toBeDefined();
  });
});

describe('seed-admin — email conflict handling', () => {
  it('throws when an existing user with the same email has a non-SUPER_ADMIN role', async () => {
    const existing: SeedUserRow = {
      id: 'u1',
      email: 'admin@personascreator.com',
      role: UserRole.BRAND,
      passwordHash: 'hash',
      isActive: true,
      name: 'Brand',
    };
    const prisma = makePrisma(existing);

    await expect(runSeed(prisma, VALID_ENV)).rejects.toThrow('already exists but has role');
  });
});

describe('seed-admin — create path', () => {
  it('creates a new user when none exists', async () => {
    const prisma = makePrisma(null);
    const result = await runSeed(prisma, VALID_ENV);

    expect(result.created).toBe(true);
    expect(prisma.user.create).toHaveBeenCalledTimes(1);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('creates user with SUPER_ADMIN role', async () => {
    const prisma = makePrisma(null);
    await runSeed(prisma, VALID_ENV);

    const createCall = (prisma.user.create as jest.Mock).mock.calls[0][0];
    expect(createCall.data.role).toBe(UserRole.SUPER_ADMIN);
  });

  it('creates user with isActive=true and isVerified=true', async () => {
    const prisma = makePrisma(null);
    await runSeed(prisma, VALID_ENV);

    const createCall = (prisma.user.create as jest.Mock).mock.calls[0][0];
    expect(createCall.data.isActive).toBe(true);
    expect(createCall.data.isVerified).toBe(true);
  });

  it('never stores the plain-text password — stores a bcrypt hash', async () => {
    const prisma = makePrisma(null);
    await runSeed(prisma, VALID_ENV);

    const createCall = (prisma.user.create as jest.Mock).mock.calls[0][0];
    const hash = createCall.data.passwordHash as string;

    expect(hash).not.toBe(VALID_ENV.ADMIN_PASSWORD);
    expect(hash).toMatch(/^\$2[aby]\$\d+\$/); // bcrypt format
    const matches = await bcrypt.compare(VALID_ENV.ADMIN_PASSWORD, hash);
    expect(matches).toBe(true);
  });

  it('uses ADMIN_EMAIL env var when set', async () => {
    const prisma = makePrisma(null);
    await runSeed(prisma, { ...VALID_ENV, ADMIN_EMAIL: 'custom@example.com' });

    const createCall = (prisma.user.create as jest.Mock).mock.calls[0][0];
    expect(createCall.data.email).toBe('custom@example.com');
  });

  it('uses ADMIN_NAME env var when set', async () => {
    const prisma = makePrisma(null);
    await runSeed(prisma, { ...VALID_ENV, ADMIN_NAME: 'Platform Admin' });

    const createCall = (prisma.user.create as jest.Mock).mock.calls[0][0];
    expect(createCall.data.name).toBe('Platform Admin');
  });
});

describe('seed-admin — idempotency (update path)', () => {
  it('updates instead of creating when SUPER_ADMIN already exists', async () => {
    const existing: SeedUserRow = {
      id: 'existing-id',
      email: 'admin@personascreator.com',
      role: UserRole.SUPER_ADMIN,
      passwordHash: 'old-hash',
      isActive: true,
      name: 'Super Admin',
    };
    const prisma = makePrisma(existing);

    const result = await runSeed(prisma, VALID_ENV);

    expect(result.created).toBe(false);
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('updates the password hash and sets isActive=true on re-seed', async () => {
    const existing: SeedUserRow = {
      id: 'existing-id',
      email: 'admin@personascreator.com',
      role: UserRole.SUPER_ADMIN,
      passwordHash: 'old-hash',
      isActive: false, // simulate a previously deactivated admin
      name: 'Super Admin',
    };
    const prisma = makePrisma(existing);

    await runSeed(prisma, VALID_ENV);

    const updateCall = (prisma.user.update as jest.Mock).mock.calls[0][0];
    expect(updateCall.data.isActive).toBe(true);
    expect(updateCall.data.passwordHash).not.toBe('old-hash');
  });
});
