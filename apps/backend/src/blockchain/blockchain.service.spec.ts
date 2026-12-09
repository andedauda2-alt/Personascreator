/**
 * blockchain.service.spec.ts
 *
 * Tests for BlockchainService — covers:
 *   1. canonicalize() produces deterministic output regardless of key order
 *   2. computeReportHash() produces the same hash for the same document
 *   3. Two different documents produce different hashes
 *   4. isConfigured returns false when env vars are absent
 */

import { BlockchainService, canonicalize, sha256Hex } from './blockchain.service';

describe('canonicalize()', () => {
  it('sorts object keys deterministically', () => {
    const a = canonicalize({ z: 1, a: 2, m: 3 });
    const b = canonicalize({ m: 3, z: 1, a: 2 });
    expect(a).toBe(b);
    expect(a).toBe('{"a":2,"m":3,"z":1}');
  });

  it('sorts nested object keys recursively', () => {
    const result = canonicalize({ outer: { z: 'last', a: 'first' } });
    expect(result).toBe('{"outer":{"a":"first","z":"last"}}');
  });

  it('preserves array order (arrays are not sorted)', () => {
    const result = canonicalize({ items: [3, 1, 2] });
    expect(result).toBe('{"items":[3,1,2]}');
  });

  it('handles null and primitive values', () => {
    expect(canonicalize(null)).toBe('null');
    expect(canonicalize(42)).toBe('42');
    expect(canonicalize('hello')).toBe('"hello"');
  });
});

describe('BlockchainService.computeReportHash()', () => {
  const service = new BlockchainService();

  it('returns the same hash when called twice on the same document', () => {
    const doc = { z: 'last', a: 'first', items: [1, 2, 3] };
    expect(service.computeReportHash(doc)).toBe(service.computeReportHash(doc));
  });

  it('returns the same hash regardless of original key order', () => {
    const docA = { z: 'last', a: 'first' };
    const docB = { a: 'first', z: 'last' };
    expect(service.computeReportHash(docA)).toBe(service.computeReportHash(docB));
  });

  it('returns different hashes for different documents', () => {
    const docA = { reach: 50_000 };
    const docB = { reach: 50_001 };
    expect(service.computeReportHash(docA)).not.toBe(service.computeReportHash(docB));
  });

  it('returns a 64-character hex string (SHA-256)', () => {
    const hash = service.computeReportHash({ campaign: { id: 'test-id' } });
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('BlockchainService.isConfigured', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    Object.assign(process.env, originalEnv);
    if (!originalEnv['SEPOLIA_RPC_URL']) delete process.env['SEPOLIA_RPC_URL'];
    if (!originalEnv['DEPLOYER_PRIVATE_KEY']) delete process.env['DEPLOYER_PRIVATE_KEY'];
    if (!originalEnv['REPORT_REGISTRY_ADDRESS']) delete process.env['REPORT_REGISTRY_ADDRESS'];
  });

  it('returns false when all blockchain env vars are absent', () => {
    delete process.env['SEPOLIA_RPC_URL'];
    delete process.env['DEPLOYER_PRIVATE_KEY'];
    delete process.env['REPORT_REGISTRY_ADDRESS'];
    const s = new BlockchainService();
    expect(s.isConfigured).toBe(false);
  });

  it('returns false when only SEPOLIA_RPC_URL is set', () => {
    process.env['SEPOLIA_RPC_URL'] = 'https://example.com';
    delete process.env['DEPLOYER_PRIVATE_KEY'];
    delete process.env['REPORT_REGISTRY_ADDRESS'];
    const s = new BlockchainService();
    expect(s.isConfigured).toBe(false);
  });

  it('returns true when all three vars are set', () => {
    process.env['SEPOLIA_RPC_URL'] = 'https://example.com';
    process.env['DEPLOYER_PRIVATE_KEY'] = '0'.repeat(64);
    process.env['REPORT_REGISTRY_ADDRESS'] = '0x' + '0'.repeat(40);
    const s = new BlockchainService();
    expect(s.isConfigured).toBe(true);
  });
});

describe('sha256Hex()', () => {
  it('produces a known hash for an empty string', () => {
    // SHA-256 of "" is e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
});
