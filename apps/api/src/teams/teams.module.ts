import { Module } from '@nestjs/common';
import { TeamsController } from './teams.controller.js';
import { TeamsService } from './teams.service.js';
import { TeamsDb } from './repo/teams.db.js';
import { TEAMS_REPO } from './repo/teams.repo.js';
import { DbModule } from '../db.module.js';
import { FeatureGateModule } from '../feature-gate/feature-gate.module.js';
import { CitiesModule } from '../cities/cities.module.js';
import { StorageModule } from '../storage/storage.module.js';

/**
 * TeamsModule — Team management module (Revenue Model v2).
 *
 * Features:
 * - Team creation with optional fee (PRO users bypass)
 * - Multi-team membership
 * - Team invitations
 * - Image uploads (max 3 per team)
 * - Availability toggle for matchmaking
 * - Admin operations (block/unblock)
 *
 * Dependencies:
 * - DbModule: Database access
 * - FeatureGateModule: Fee checks + PRO subscription bypass
 * - CitiesModule: City validation
 * - StorageModule: Image uploads
 */
@Module({
  imports: [
    DbModule,
    FeatureGateModule,
    CitiesModule,
    StorageModule,
  ],
  controllers: [TeamsController],
  providers: [
    TeamsService,
    {
      provide: TEAMS_REPO,
      useClass: TeamsDb,
    },
  ],
  exports: [TeamsService, TEAMS_REPO],
})
export class TeamsModule {}

// Made with Bob