import { Module } from '@nestjs/common';
import { MatchmakingController } from './matchmaking.controller.js';
import { MatchmakingService } from './matchmaking.service.js';
import { MatchmakingDb } from './repo/matchmaking.db.js';
import { MATCHMAKING_REPO } from './repo/matchmaking.repo.js';
import { DbModule } from '../db.module.js';
import { FeatureGateModule } from '../feature-gate/feature-gate.module.js';
import { TeamsModule } from '../teams/teams.module.js';

/**
 * MatchmakingModule — Team matchmaking functionality (Revenue Model v2).
 *
 * Provides:
 * - Match request creation and management
 * - Accept/reject flow with auto-cancellation
 * - Team availability updates on match acceptance
 * - Optional matchmaking fee integration (PRO users bypass)
 */
@Module({
  imports: [DbModule, FeatureGateModule, TeamsModule],
  controllers: [MatchmakingController],
  providers: [
    MatchmakingService,
    {
      provide: MATCHMAKING_REPO,
      useClass: MatchmakingDb,
    },
  ],
  exports: [MatchmakingService],
})
export class MatchmakingModule {}

// Made with Bob