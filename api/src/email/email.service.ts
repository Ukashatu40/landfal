import { Injectable, Logger } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';
import { ConfigService } from '@nestjs/config';

/**
 * Transactional email. Every send is best-effort: a mail outage is logged but
 * never fails the request that triggered it (e.g. sign-up must still succeed).
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly mailerService: MailerService,
    private readonly configService: ConfigService,
  ) {}

  private get appName(): string {
    return this.configService.get<string>('APP_NAME', 'Landfall');
  }

  /** Public URL of the web app, used to build links in emails. */
  private get webUrl(): string {
    const first = (this.configService.get<string>('FRONTEND_URL') ?? '')
      .split(',')[0]
      .trim();
    return (first || 'http://localhost:3000').replace(/\/$/, '');
  }

  private async send(
    to: string,
    subject: string,
    template: string,
    context: Record<string, unknown>,
  ): Promise<void> {
    try {
      const info: unknown = await this.mailerService.sendMail({
        to,
        subject: `${subject} - ${this.appName}`,
        template,
        context: {
          appName: this.appName,
          webUrl: this.webUrl,
          supportEmail: this.configService.get<string>('EMAIL_FROM', ''),
          year: new Date().getFullYear(),
          ...context,
        },
      });
      // The relay's reply (e.g. "250 2.0.0 OK: queued as <id>") is what to
      // search for in the provider's logs when a "sent" email never arrives.
      const { response, envelope } = (info ?? {}) as {
        response?: string;
        envelope?: { from?: string };
      };
      this.logger.log(
        `"${template}" email sent to ${to} from ${envelope?.from ?? '?'}: ${response ?? 'no reply'}`,
      );
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? (error.stack ?? error.message)
          : JSON.stringify(error);
      this.logger.error(`Failed to send "${template}" email to ${to}`, message);
    }
  }

  sendWelcomeEmail(email: string, firstName: string): Promise<void> {
    return this.send(email, 'Welcome', 'welcome', {
      firstName,
      loginUrl: `${this.webUrl}/login`,
    });
  }

  sendVerificationEmail(
    email: string,
    firstName: string,
    token: string,
  ): Promise<void> {
    const query = `email=${encodeURIComponent(email)}&token=${token}`;
    return this.send(email, 'Verify your email', 'verify-email', {
      firstName,
      verifyUrl: `${this.webUrl}/verify-email?${query}`,
      expiryTime: '24 hours',
    });
  }

  sendPasswordResetEmail(
    email: string,
    firstName: string,
    resetToken: string,
  ): Promise<void> {
    return this.send(email, 'Your password reset code', 'forgot-password', {
      firstName,
      resetToken,
      expiryTime: '10 minutes',
    });
  }

  sendPasswordResetConfirmation(
    email: string,
    firstName: string,
  ): Promise<void> {
    return this.send(
      email,
      'Your password was changed',
      'reset-password-confirmation',
      { firstName, loginUrl: `${this.webUrl}/login` },
    );
  }

  sendPasswordChangedEmail(email: string, firstName: string): Promise<void> {
    return this.sendPasswordResetConfirmation(email, firstName);
  }
}
