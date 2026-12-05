import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './user/user.module';
import { SchoolsModule } from './schools/schools.module';
import { ProgramsModule } from './programs/programs.module';
import { CloudinaryModule } from './cloudinary/cloudinary.module';
import { ScholarshipModule } from './scholarship/scholarship.module';
import databaseConfig from './config/database.config';
import { BlogsModule } from './blogs/blogs.module';
import jwtConfig from './config/jwt.config';
import cloudinaryConfig from './config/cloudinary.config';
import { EmailModule } from './email/email.module';
import { ProfilesModule } from './profiles/profiles.module';
import { ApplicationsModule } from './applications/applications.module';
import { DocumentsModule } from './documents/documents.module';
import { PaymentsModule } from './payments/payments.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { NotificationsModule } from './notifications/notifications.module';
import { DashboardModule } from './dashboard/dashboard.module';
import * as Joi from 'joi';

/** Required in production; optional in development so the API boots without accounts. */
const integrationKey = () =>
  Joi.string().when('NODE_ENV', {
    is: 'production',
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  });

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'production', 'test')
          .default('development'),
        PORT: Joi.number().default(8002),

        DB_HOST: Joi.string().required(),
        DB_PORT: Joi.number().default(3306),
        DB_USERNAME: Joi.string().required(),
        DB_PASSWORD: Joi.string().required(),
        DB_NAME: Joi.string().required(),

        JWT_SECRET: Joi.string().required(),
        JWT_EXPIRES_IN: Joi.string().default('1h'),
        JWT_REFRESH_SECRET: Joi.string().required(),
        JWT_REFRESH_EXPIRES_IN: Joi.string().default('30d'),

        DB_SYNC: Joi.boolean().optional(),

        SMTP_HOST: Joi.string().allow('').optional(),
        SMTP_PORT: Joi.number().empty('').optional(),
        SMTP_USER: Joi.string().allow('').optional(),
        SMTP_PASSWORD: Joi.string().allow('').optional(),
        EMAIL_FROM: Joi.string().allow('').optional(),

        CLOUDINARY_CLOUD_NAME: integrationKey(),
        CLOUDINARY_API_KEY: integrationKey(),
        CLOUDINARY_API_SECRET: integrationKey(),

        PAYSTACK_SECRET_KEY: integrationKey(),
        STRIPE_SECRET_KEY: integrationKey(),
        STRIPE_WEBHOOK_SECRET: integrationKey(),

        FIREBASE_PROJECT_ID: Joi.string().allow('').optional(),
        FIREBASE_CLIENT_EMAIL: Joi.string().allow('').optional(),
        FIREBASE_PRIVATE_KEY: Joi.string().allow('').optional(),

        DB_SSL: Joi.string().valid('true', 'false').optional(),
        FRONTEND_URL: Joi.string().allow('').optional(),
        TRUST_PROXY: Joi.boolean().default(false),
        RATE_LIMIT_WINDOW_MS: Joi.number().default(60000),
        RATE_LIMIT_MAX_REQUESTS: Joi.number().default(100),
      }),
      envFilePath: '.env',
      load: [databaseConfig, jwtConfig, cloudinaryConfig],
    }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProduction = config.get<string>('NODE_ENV') === 'production';
        // Schema auto-sync is opt-in via DB_SYNC (defaults on only in
        // development) and is never allowed in production — use migrations.
        const dbSync = config.get<boolean>('DB_SYNC');
        const synchronize =
          !isProduction &&
          (dbSync ?? config.get<string>('NODE_ENV') === 'development');

        return {
          type: 'mysql' as const,
          host: config.get<string>('DB_HOST'),
          port: config.get<number>('DB_PORT'),
          username: config.get<string>('DB_USERNAME'),
          password: config.get<string>('DB_PASSWORD'),
          database: config.get<string>('DB_NAME'),
          autoLoadEntities: true,
          synchronize,
          migrations: ['dist/database/migrations/*.js'],
          migrationsRun: false,
          // Managed MySQL hosts (TiDB Cloud, PlanetScale, ...) require TLS.
          ssl:
            config.get<string>('DB_SSL') === 'true'
              ? { minVersion: 'TLSv1.2', rejectUnauthorized: true }
              : undefined,
        };
      },
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            ttl: config.get<number>('RATE_LIMIT_WINDOW_MS', 60000),
            limit: config.get<number>('RATE_LIMIT_MAX_REQUESTS', 100),
          },
        ],
      }),
    }),
    UsersModule,
    AuthModule,
    SchoolsModule,
    ProgramsModule,
    CloudinaryModule,
    ScholarshipModule,
    EmailModule,
    BlogsModule,
    ProfilesModule,
    ApplicationsModule,
    DocumentsModule,
    PaymentsModule,
    RecommendationsModule,
    NotificationsModule,
    DashboardModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Order matters: throttle first, then authenticate. Routes opt out of
    // authentication with @Public(); everything else requires a valid JWT.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
