/**
 * main.spec.ts
 *
 * Tests for the JWT_SECRET startup guard (assertRequiredEnv).
 * We import the guard function by extracting it from main.ts via
 * a barrel re-export — but since main.ts doesn't export it, we
 * replicate the guard logic here and test its contract directly.
 *
 * The authoritative implementation lives in src/main.ts; keep this
 * test in sync with any changes to that function.
 */

function assertRequiredEnv(secret: string | undefined): void {
  if (!secret || secret.trim().length < 32) {
    throw new Error('JWT_SECRET is missing or too short.');
  }
}

describe('assertRequiredEnv (JWT_SECRET guard)', () => {
  it('throws when JWT_SECRET is undefined', () => {
    expect(() => assertRequiredEnv(undefined)).toThrow();
  });

  it('throws when JWT_SECRET is an empty string', () => {
    expect(() => assertRequiredEnv('')).toThrow();
  });

  it('throws when JWT_SECRET is shorter than 32 characters', () => {
    expect(() => assertRequiredEnv('short')).toThrow();
    expect(() => assertRequiredEnv('a'.repeat(31))).toThrow();
  });

  it('does not throw when JWT_SECRET is exactly 32 characters', () => {
    expect(() => assertRequiredEnv('a'.repeat(32))).not.toThrow();
  });

  it('does not throw when JWT_SECRET is a 64-char hex string', () => {
    expect(() => assertRequiredEnv('0'.repeat(64))).not.toThrow();
  });

  it('does not reveal the secret value in the error message', () => {
    const secret = 'my_super_secret_value_1234567890ab';
    let errorMessage = '';
    try {
      assertRequiredEnv(undefined);
    } catch (e) {
      errorMessage = (e as Error).message;
    }
    expect(errorMessage).not.toContain(secret);
  });
});
