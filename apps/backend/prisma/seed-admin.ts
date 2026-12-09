/**
 * seed-admin.ts — creates (or idempotently updates) the initial SUPER_ADMIN account.
 *
 * Usage:
 *   npx ts-node -r tsconfig-paths/register prisma/seed-admin.ts
 *
 * Configuration via environment variables (falls back to dev defaults):
 *   ADMIN_EMAIL     — super admin email  (default: admin@personascreator.com)
 *   ADMIN_PASSWORD  — super admin password (must be set in production)
 *   ADMIN_NAME      — display name       (default: Super Admin)
 *
 * Safe to re-run: if the account already exists it updates the password hash
 * and ensures isActive=true. It never creates a second super admin with the
 * same email.
 */

import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL ?? 'admin@personascreator.com';
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME ?? 'Super Admin';

  if (!password) {
    throw new Error(
      'ADMIN_PASSWORD environment variable is required.\n' +
        'Set it before running this script: $env:ADMIN_PASSWORD="your-secure-password"',
    );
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
    console.log(`✔  Super admin account updated: ${email}`);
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
    console.log(`✔  Super admin account created: ${email}`);
  }
}

main()
  .catch((err) => {
    console.error('✖  Seed failed:', err.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
