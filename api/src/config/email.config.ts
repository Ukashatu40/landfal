import { ConfigService } from '@nestjs/config';
import { MailerOptions } from '@nestjs-modules/mailer';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import { join } from 'path';

export const getEmailConfig = (configService: ConfigService): MailerOptions => {
  return {
    transport: {
      host: configService.get<string>('SMTP_HOST'), // sandbox.smtp.mailtrap.io
      port: configService.get<number>('SMTP_PORT', 2525),
      secure: configService.get<boolean>('SMTP_SECURE', false),
      // Sends are awaited inside requests (sign-up, resend): never let a stalled
      // mail server hold one for nodemailer's 2-minute default.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      auth: {
        user: configService.get<string>('SMTP_USER'),
        pass: configService.get<string>('SMTP_PASSWORD'),
      },
    },
    defaults: {
      from: `"${configService.get<string>('APP_NAME', 'Landfall')}" <${configService.get<string>('EMAIL_FROM')}>`,
    },
    template: {
      // Points to the compiled templates in the dist folder
      dir: join(process.cwd(), 'dist/email/templates'),
      adapter: new HandlebarsAdapter(),
      options: {
        strict: true,
      },
    },
  };
};
