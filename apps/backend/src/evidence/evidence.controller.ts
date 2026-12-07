import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import type { SafeUser } from '../auth/auth.service';
import { EvidenceService } from './evidence.service';

@Controller('submissions/:submissionId/evidence')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubmissionEvidenceController {
  constructor(private readonly evidence: EvidenceService) {}

  /** POST /submissions/:id/evidence — multipart, field name "file". */
  @Post()
  @Roles(UserRole.INFLUENCER)
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @CurrentUser() user: SafeUser,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('file field is required');
    }
    return this.evidence.store(user, submissionId, file);
  }
}

@Controller('evidence')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EvidenceController {
  constructor(private readonly evidenceService: EvidenceService) {}

  /** GET /evidence/:id/file — streams the file to authorized users. */
  @Get(':id/file')
  async getFile(
    @CurrentUser() user: SafeUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const { path: filePath, originalName, mimeType } =
      await this.evidenceService.resolveFile(user, id);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${originalName}"`);
    res.sendFile(filePath);
  }
}
