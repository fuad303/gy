import { Module } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { USERS_REPO } from './repo/users.repo.js';
import { UsersDb } from './repo/users.db.js';
import { StorageModule } from '../storage/storage.module.js';
import { CitiesModule } from '../cities/cities.module.js';

// ─────────────────────────────────────────────────────────────────────────────
// USERS MODULE
//
// Provides user profile management and admin operations.
// Imports StorageModule for profile image uploads.
// Imports CitiesModule for city validation.
// PlatformConfigModule is global, so no need to import.
// ─────────────────────────────────────────────────────────────────────────────

@Module({
  imports: [StorageModule, CitiesModule],
  controllers: [UsersController],
  providers: [
    UsersService,
    {
      provide: USERS_REPO,
      useClass: UsersDb,
    },
  ],
  exports: [UsersService, USERS_REPO],
})
export class UsersModule {}

// Made with Bob
