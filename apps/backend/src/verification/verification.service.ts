import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { VerificationResult } from '@prisma/client';
import { sha256Hex, canonicalize } from '../blockchain/blockchain.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { ReportsService } from '../reports/reports.service';

/**
 * VerificationService — checks a submitted report document against the
 * recorded hash. Primary source is the on-chain registry; when the
 * chain is unreachable or unconfigured it falls back to the hash
 * stored at finalization. Every check is logged (DEC-014: the
 * campaign_id column accepts unknown IDs — NOT_FOUND is a valid result).
 */
@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly blockchain: BlockchainService,
    private readonly reports: ReportsService,
  ) {}

  async check(submitted: unknown, ipAddress?: string) {
    let result: VerificationResult;
    let detail: string;
    let campaignId: string | null = null;
    let submittedHash: string | null = null;

    try {
      const doc = submitted as { campaign?: { id?: string }; campaignId?: string };
      campaignId = doc?.campaign?.id ?? doc?.campaignId ?? null;
      submittedHash = sha256Hex(canonicalize(submitted));

      if (!campaignId) {
        result = VerificationResult.PARSE_ERROR;
        detail = 'Report document does not contain a campaign reference (campaign.id).';
      } else {
        const onChain = await this.blockchain.getOnChainRecord(campaignId);
        if (onChain) {
          if (onChain.reportHash === submittedHash) {
            result = VerificationResult.VERIFIED;
            detail = 'Hash matches the on-chain record. This report has not been altered.';
          } else {
            result = VerificationResult.ALTERED;
            detail = 'This document does not match the hash recorded on-chain — it has been altered.';
          }
        } else {
          // No on-chain record (chain unconfigured/unreachable, or never
          // recorded). Fall back to the stored hash at finalization.
          const storedHash = await this.reports.findHashByCampaignId(campaignId);
          if (storedHash == null) {
            result = VerificationResult.NOT_FOUND;
            detail = 'No on-chain record exists for this campaign.';
          } else if (storedHash === submittedHash) {
            result = VerificationResult.VERIFIED;
            detail = 'Hash matches the recorded report. (Verified against the stored record; no on-chain record was reachable.)';
          } else {
            result = VerificationResult.ALTERED;
            detail = 'This document does not match the recorded hash — it has been altered.';
          }
        }
      }
    } catch (err) {
      this.logger.warn(`Verification parse error: ${String(err)}`);
      result = VerificationResult.PARSE_ERROR;
      detail = 'The submitted document could not be parsed as a report.';
    }

    await this.log(campaignId, submittedHash, result, ipAddress).catch((err) =>
      this.logger.error(`Failed to write verification log: ${String(err)}`),
    );

    return {
      result,
      detail,
      campaignId,
      submittedHash,
    };
  }

  private log(
    campaignId: string | null,
    submittedHash: string | null,
    result: VerificationResult,
    ipAddress?: string,
  ) {
    return this.prisma.verificationLog.create({
      data: {
        campaignId, // no FK (DEC-014) — unknown campaign IDs are valid
        submittedHash,
        result,
        ipAddress: ipAddress ?? null,
      },
    });
  }
}
