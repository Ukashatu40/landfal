import { Reflector } from '@nestjs/core';
import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import * as express from 'express';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { ResponseTransformInterceptor } from './common/interceptors/response-transform.interceptor';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

/**
 * Wires middleware, validation, serialization and error handling. Shared by
 * `main.ts` and tests so both exercise the exact same request pipeline.
 */
export function setupApp(app: NestExpressApplication): void {
  // Behind a reverse proxy/load balancer, rate limiting must key on the real
  // client IP, not the proxy's. Opt-in so direct deployments aren't spoofable.
  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }

  app.use(
    '/api/v1/payments/webhook/paystack',
    express.raw({ type: 'application/json' }),
  );
  app.use(
    '/api/v1/payments/webhook/stripe',
    express.raw({ type: 'application/json' }),
  );

  app.use(
    helmet({
      crossOriginResourcePolicy: false,
    }),
  );

  app.setGlobalPrefix('api/v1');

  // FRONTEND_URL may hold several comma-separated origins.
  const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:8001')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());
  // ClassSerializerInterceptor honours @Exclude() on entities, so password
  // hashes and reset tokens never leak through joined relations.
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new ClassSerializerInterceptor(app.get(Reflector)),
    new ResponseTransformInterceptor(),
  );
  app.enableShutdownHooks();
}
