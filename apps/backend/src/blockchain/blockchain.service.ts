import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { ethers } from 'ethers';

/**
 * Minimal ABI for ReportRegistry.sol:
 *   function record(string campaignId, bytes32 reportHash) external
 *   function getRecord(string campaignId) external view
 *     returns (bytes32 reportHash, uint256 timestamp, address recorder)
 */
const ABI = [
  'function record(string campaignId, bytes32 reportHash)',
  'function getRecord(string campaignId) view returns (bytes32 reportHash, uint256 timestamp, address recorder)',
];

/**
 * Canonical JSON serialization: all object keys sorted recursively, no
 * whitespace. The same document always produces the same string, so
 * the SHA-256 hash is reproducible across stores (architecture.md §5).
 */
export function canonicalize(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = sortValue((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  if (value instanceof Date) return value.toISOString();
  return value;
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export type OnChainRecord = {
  reportHash: string; // hex without 0x, comparable to our stored hash
  timestamp: number;
  recorder: string;
};

/**
 * BlockchainService — computes report hashes and talks to the
 * ReportRegistry contract on Sepolia. Fully optional at runtime:
 * when SEPOLIA_RPC_URL / DEPLOYER_PRIVATE_KEY / REPORT_REGISTRY_ADDRESS
 * are not configured, write attempts fail gracefully and the report
 * stays in PENDING for retry.
 */
@Injectable()
export class BlockchainService {
  private readonly logger = new Logger(BlockchainService.name);

  get isConfigured(): boolean {
    return !!(
      process.env.SEPOLIA_RPC_URL &&
      process.env.DEPLOYER_PRIVATE_KEY &&
      process.env.REPORT_REGISTRY_ADDRESS
    );
  }

  /** Deterministic hash of a report document. */
  computeReportHash(reportJson: unknown): string {
    return sha256Hex(canonicalize(reportJson));
  }

  private get contract(): ethers.Contract | null {
    if (!this.isConfigured) return null;
    try {
      const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL!);
      const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY!, provider);
      return new ethers.Contract(
        process.env.REPORT_REGISTRY_ADDRESS!,
        ABI,
        wallet,
      );
    } catch (err) {
      this.logger.warn(`Blockchain setup failed: ${String(err)}`);
      return null;
    }
  }

  /**
   * Write the hash on-chain. Timeout 45 s. Throws on failure so the
   * caller can mark the report PENDING for retry.
   */
  async recordOnChain(campaignId: string, reportHash: string): Promise<{ txHash: string; blockNumber: number }> {
    const contract = this.contract;
    if (!contract) {
      throw new Error('Blockchain not configured (SEPOLIA_RPC_URL / DEPLOYER_PRIVATE_KEY / REPORT_REGISTRY_ADDRESS)');
    }
    const tx = await contract.record(campaignId, '0x' + reportHash, { gasLimit: 200000 });
    const receipt = await Promise.race([
      tx.wait(1),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Sepolia confirmation timeout (45s)')), 45_000),
      ),
    ]);
    return { txHash: tx.hash as string, blockNumber: receipt.blockNumber };
  }

  /**
   * Read the on-chain record for a campaign. Returns null when the
   * chain is unreachable or no record exists — callers must treat
   * that as NOT_FOUND, not as an error.
   */
  async getOnChainRecord(campaignId: string): Promise<OnChainRecord | null> {
    if (!this.isConfigured) return null;
    try {
      const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL!);
      const contract = new ethers.Contract(
        process.env.REPORT_REGISTRY_ADDRESS!,
        ABI,
        provider,
      );
      const [reportHash, timestamp, recorder] = await contract.getRecord(campaignId);
      if (reportHash === ethers.ZeroHash) return null;
      return {
        reportHash: (reportHash as string).replace(/^0x/, ''),
        timestamp: Number(timestamp),
        recorder: recorder as string,
      };
    } catch (err) {
      this.logger.warn(`getRecord failed: ${String(err)}`);
      return null;
    }
  }
}
