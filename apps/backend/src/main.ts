import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import cookieParser = require('cookie-parser');
import helmet from 'helmet';

/**
 * Validates critical environment variables before the application starts.
 * Throws immediately — with a safe message that does not reveal values —
 * so a misconfigured deployment fails fast rather than running insecurely.
 */
function assertRequiredEnv(): void {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 32) {
    throw new Error(
      'JWT_SECRET is missing or too short. ' +
        'Set a random string of at least 32 characters in your environment. ' +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"',
    );
  }
}

/**
 * main.ts — NestJS application bootstrap.
 *
 * Security configuration applied here:
 *   - assertRequiredEnv: fails fast when JWT_SECRET is absent or too short
 *   - helmet: standard HTTP security headers
 *   - cookieParser: required for reading httpOnly JWT cookies
 *   - ValidationPipe (global): class-validator enforcement on all DTOs
 *   - GlobalHttpExceptionFilter: standard { statusCode, message, error } shape
 *   - CORS: restricted to FRONTEND_URL
 */
async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Fail fast — before any module initialises
  assertRequiredEnv();

  const app = await NestFactory.create(AppModule);

  // Security headers
  app.use(helmet());

  // Cookie parsing (required for JWT httpOnly cookie auth)
  app.use(cookieParser());

  // Global prefix — all routes are under /api/v1
  app.setGlobalPrefix('api/v1');

  // Global input validation using class-validator
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global exception filter — standard error response shape
  app.useGlobalFilters(new GlobalHttpExceptionFilter());

  // CORS — restricted to frontend origin; credentials required for cookies
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Health check and root info endpoints
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.get('/health', (_req: unknown, res: { json: (o: object) => void }) => {
    res.json({ status: 'ok' });
  });
  expressApp.get('/api/v1/health', (_req: unknown, res: { json: (o: object) => void }) => {
    res.json({ status: 'ok' });
  });
  expressApp.get('/', (_req: unknown, res: { json: (o: object) => void }) => {
    res.json({ name: 'PersonasCreator API', version: '1.0', status: 'ok', docs: '/api/v1' });
  });

  const port = process.env.PORT ?? 3001;
  await app.listen(port);

  logger.log(`PersonasCreator API running on http://localhost:${port}/api/v1`);
}

bootstrap();
