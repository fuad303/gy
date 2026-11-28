import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { STORAGE_SERVICE } from './storage.interface.js';
import { LocalStorageService } from './local-storage.service.js';
import { S3StorageService } from './s3-storage.service.js';

/**
 * StorageModule — Provides file storage abstraction.
 * 
 * The active implementation is determined by STORAGE_DRIVER env variable:
 * - 'local': Uses LocalStorageService (stores files on disk)
 * - 's3': Uses S3StorageService (stores files on AWS S3)
 * 
 * Modules should inject STORAGE_SERVICE token to use storage.
 */
@Module({
  imports: [ConfigModule],
  providers: [
    LocalStorageService,
    S3StorageService,
    {
      provide: STORAGE_SERVICE,
      useFactory: (
        configService: ConfigService,
        localStorage: LocalStorageService,
        s3Storage: S3StorageService,
      ) => {
        const driver = configService.get<string>('STORAGE_DRIVER', 'local');
        
        if (driver === 's3') {
          return s3Storage;
        }
        
        return localStorage;
      },
      inject: [ConfigService, LocalStorageService, S3StorageService],
    },
  ],
  exports: [STORAGE_SERVICE],
})
export class StorageModule {}

// Made with Bob
