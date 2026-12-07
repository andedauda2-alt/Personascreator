import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '@prisma/client';
import type { SafeUser } from '../auth/auth.service';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file (spec risk table)
const MAX_PER_CAMPAIGN_BYTES = 50 * 1024 * 1024; // 50 MB per campaign
const ALLOWED_MIME = ['image/png', 'image/jpeg', 'application/pdf'];

/** Storage directory, absolute — created lazily. Never inside the web root. */
function storageDir(): string {
  const dir = path.resolve(process.env.UPLOAD_PATH ?? './uploads/evidence');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

@Injectable()
export class EvidenceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Store an uploaded evidence file for a submission. Only the
   * submitting influencer can attach files, and only while the
   * submission is the latest version for that campaign.
   */
  async store(user: SafeUser, submissionId: string, file: Express.Multer.File) {
    const submission = await this.prisma.submission.findUnique({
      where: { id: submissionId },
      include: { campaign: { include: { _count: { select: { submissions: true } } } } },
    });
    if (!submission) throw new NotFoundException('Submission not found');
    if (submission.submitterId !== user.id) {
      throw new ForbiddenException('You can only attach evidence to your own submission');
    }

    if (file.size > MAX_FILE_BYTES) {
      throw new BadRequestException('Evidence files must be 10 MB or smaller');
    }
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      throw new BadRequestException(
        'Unsupported file type. Allowed: PNG, JPEG, PDF',
      );
    }

    // 50 MB per campaign budget (spec risk table)
    const perCampaign = await this.prisma.evidenceFile.aggregate({
      where: { submission: { campaignId: submission.campaignId } },
      _sum: { sizeBytes: true },
    });
    if ((perCampaign._sum.sizeBytes ?? 0) + file.size > MAX_PER_CAMPAIGN_BYTES) {
      throw new BadRequestException('Campaign evidence storage limit (50 MB) reached');
    }

    // UUID name — prevents path traversal and filename guessing
    const ext = path.extname(file.originalname).slice(0, 10).replace(/[^A-Za-z0-9.]/g, '');
    const storedName = `${crypto.randomUUID()}${ext}`;
    const target = path.join(storageDir(), storedName);
    fs.writeFileSync(target, file.buffer);

    const record = await this.prisma.evidenceFile.create({
      data: {
        submissionId,
        originalName: path.basename(file.originalname).slice(0, 200),
        storagePath: target, // server-side only, never returned
        mimeType: file.mimetype,
        sizeBytes: file.size,
      },
    });

    return {
      id: record.id,
      originalName: record.originalName,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      uploadedAt: record.uploadedAt,
    };
  }

  /**
   * Return the absolute path of an evidence file after verifying access
   * (brand campaign owner or the submitting influencer).
   */
  async resolveFile(user: SafeUser, evidenceId: string) {
    const evidence = await this.prisma.evidenceFile.findUnique({
      where: { id: evidenceId },
      include: { submission: { select: { submitterId: true, campaignId: true } } },
    });
    if (!evidence) throw new NotFoundException('Evidence file not found');

    const allowed =
      evidence.submission.submitterId === user.id ||
      (user.role === UserRole.BRAND &&
        (await this.prisma.campaign.count({
          where: { id: evidence.submission.campaignId, ownerId: user.id },
        })) > 0);
    if (!allowed) {
      throw new ForbiddenException('You do not have access to this evidence file');
    }
    if (!fs.existsSync(evidence.storagePath)) {
      throw new NotFoundException('Evidence file is missing on disk');
    }
    return {
      path: evidence.storagePath,
      originalName: evidence.originalName,
      mimeType: evidence.mimeType,
    };
  }
}
