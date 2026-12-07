import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

/**
 * MailService — sends invitation emails when SMTP is configured
 * (Ethereal in dev). When SMTP_USER/SMTP_PASS are empty it logs the
 * invitation link instead, so local development needs no mailbox.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async sendInvitation(to: string, campaignName: string, acceptUrl: string) {
    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
      this.logger.log(
        `SMTP not configured — invitation for ${to}: ${acceptUrl}`,
      );
      return;
    }

    const transport = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT ?? 587),
      auth: { user, pass },
    });

    await transport.sendMail({
      from: `"PersonasCreator" <${user}>`,
      to,
      subject: `Invitation to campaign "${campaignName}"`,
      text: `You have been invited to the campaign "${campaignName}".\n\nAccept here: ${acceptUrl}\n\nThis invitation expires in 7 days.`,
    });
  }
}
