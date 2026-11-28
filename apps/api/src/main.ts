import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { RequestHandler } from 'express';
import type { HelmetOptions } from 'helmet';
import * as helmetModule from 'helmet';
import morgan from 'morgan';
import { join } from 'path';
import { AppModule } from './app.module.js';
import { SeedService } from './seed/seed.service.js';

const createHelmetMiddleware = helmetModule.default as (
  options?: Readonly<HelmetOptions>,
) => RequestHandler;

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'debug', 'verbose', 'fatal'],
  });

  const configService = app.get(ConfigService);
  const storageDriver = configService.get<string>('STORAGE_DRIVER', 'local');
  const frontendUrl = configService.get<string>('FRONTEND_URL')?.replace(/\/$/, '');
  const adminUrl = configService.get<string>('ADMIN_URL')?.replace(/\/$/, '');
  const port = configService.get<number>('PORT') ?? 3000;

  const allowedOrigins = [frontendUrl, adminUrl].filter(Boolean) as string[];

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
  });

  app.use(createHelmetMiddleware({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cookieParser());
  app.use(morgan('dev'));

  // Serve static files for local storage
  if (storageDriver === 'local') {
    const uploadPath = configService.get<string>('LOCAL_UPLOAD_PATH', './uploads');
    app.useStaticAssets(uploadPath, { prefix: '/uploads' });
  }

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  if (configService.get<string>('NODE_ENV') !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Maidan API')
      .setDescription(
        'Maidan futsal platform API documentation.\n\n' +
        'Auth: Sign in via GET /api/auth/sign-in/social?provider=google — ' +
        'Better Auth sets an HttpOnly session cookie automatically.',
      )
      .setVersion('1.0')
      .addCookieAuth('better-auth.session_token')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document);
  }

  await app.get(SeedService).seed();

  await app.listen(port);
  console.log(`🚀 Maidan API running on port ${port}`);
}

void bootstrap();
