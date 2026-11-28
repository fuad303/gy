import { Module } from '@nestjs/common';
import { FeatureGateService } from './feature-gate.service.js';
import { PlatformConfigModule } from '../platform-config/platform-config.module.js';
import { FeeCalculatorModule } from '../fee-calculator/fee-calculator.module.js';

/**
 * FeatureGateModule — Simplified for revenue model v2.
 *
 * Changes:
 * - Removed SubscriptionsModule (now accessed via FeeCalculatorModule)
 * - Added FeeCalculatorModule (single source of truth for fee logic)
 * - Only handles team creation and matchmaking gates
 */
@Module({
  imports: [PlatformConfigModule, FeeCalculatorModule],
  providers: [FeatureGateService],
  exports: [FeatureGateService],
})
export class FeatureGateModule {}

// Made with Bob