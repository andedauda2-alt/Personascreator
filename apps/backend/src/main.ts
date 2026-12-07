import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import cookieParser = require('cookie-parser');
import helmet from 'helmet';

/**
 * main.ts â€” NestJS application bootstrap.
 *
 * Security configuration applied here (DEC-002, architecture.md Â§7):
 *   - helmet: standard HTTP security headers
 *   - cookieParser: required for reading httpOnly JWT cookies (Phase 2)
 *   - ValidationPipe (global): class-validator enforcement on all DTOs
 *   - GlobalHttpExceptionFilter: standard { statusCode, message, error } shape
 *   - CORS: restricted to FRONTEND_URL (Phase 2 onwards)
 */
async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // Security headers
  app.use(helmet());

  // Cookie parsing (required for JWT httpOnly cookie auth in Phase 2)
  app.use(cookieParser());

  // Global prefix â€” all routes are under /api/v1
  app.setGlobalPrefix('api/v1');

  // Global input validation using class-validator
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,       // Strip fields not in DTO
      forbidNonWhitelisted: false,
      transform: true,       // Auto-transform payloads to DTO class instances
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global exception filter â€” standard error response shape
  app.useGlobalFilters(new GlobalHttpExceptionFilter());

  // CORS â€” restricted to frontend origin; credentials required for cookies
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  const port = process.env.PORT ?? 3001;
  await app.listen(port);

  logger.log(`PersonasCreator API running on http://localhost:${port}/api/v1`);
}

bootstrap();
