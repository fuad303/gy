import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SlotsController } from './slots.controller.js';
import { SlotsService } from './slots.service.js';
import { SlotsDb } from './repo/slots.db.js';
import { SLOTS_REPO } from './repo/slots.repo.js';
import { ClubsModule } from '../clubs/clubs.module.js';

/**
 * Slots module.
 * Handles slot activation, deactivation, Redis locking, and auto-release.
 *
 * Dependencies:
 * - ClubsModule (for ownership verification)
 * - ConfigModule (for PLATFORM_TIMEZONE env variable)
 * - REDIS token (provided by PlatformConfigModule, which is @Global())
 */
@Module({
  imports: [ClubsModule, ConfigModule],
  controllers: [SlotsController],
  providers: [
    SlotsService,
    {
      provide: SLOTS_REPO,
      useClass: SlotsDb,
    },
  ],
  exports: [SlotsService],
})
export class SlotsModule {}

// Made with Bob