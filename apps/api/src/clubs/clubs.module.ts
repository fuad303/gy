import { Module } from '@nestjs/common';
import { ClubsController } from './clubs.controller.js';
import { ClubsService } from './clubs.service.js';
import { ClubsDb } from './repo/clubs.db.js';
import { CLUBS_REPO } from './repo/clubs.repo.js';
import { StorageModule } from '../storage/storage.module.js';
import { CitiesModule } from '../cities/cities.module.js';
import { ArLedgerModule } from '../ar-ledger/ar-ledger.module.js';
import { PlatformConfigModule } from '../platform-config/platform-config.module.js';

@Module({
  imports: [StorageModule, CitiesModule, ArLedgerModule, PlatformConfigModule],
  controllers: [ClubsController],
  providers: [
    ClubsService,
    {
      provide: CLUBS_REPO,
      useClass: ClubsDb,
    },
  ],
  exports: [ClubsService],
})
export class ClubsModule {}

// Made with Bob
