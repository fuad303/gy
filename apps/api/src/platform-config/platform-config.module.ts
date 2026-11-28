import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { PlatformConfigController } from './platform-config.controller.js';
import { PlatformConfigService } from './platform-config.service.js';
import { PlatformConfigDb } from './repo/platform-config.db.js';
import { PLATFORM_CONFIG_REPO } from './repo/platform-config.repo.js';

/**
 * PlatformConfigModule — Global module for platform configuration.
 * 
 * Marked as @Global() so PlatformConfigService can be injected
 * anywhere without importing this module explicitly.
 * 
 * Provides Redis connection for caching config values.
 */
@Global()
@Module({
  imports: [ConfigModule],
  controllers: [PlatformConfigController],
  providers: [
    PlatformConfigService,
    {
      provide: PLATFORM_CONFIG_REPO,
      useClass: PlatformConfigDb,
    },
    {
      provide: 'REDIS',
      useFactory: (configService: ConfigService) => {
        const redisUrl = configService.get<string>('REDIS_URL');
        if (!redisUrl) {
          throw new Error('REDIS_URL environment variable is not set');
        }
        return new Redis(redisUrl);
      },
      inject: [ConfigService],
    },
  ],
  exports: [PlatformConfigService, 'REDIS'],
})
export class PlatformConfigModule {}

// Made with Bob
