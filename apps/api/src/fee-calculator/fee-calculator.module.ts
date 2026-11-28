import { Module } from '@nestjs/common';
import { FeeCalculatorService } from './fee-calculator.service.js';
import { PlatformConfigModule } from '../platform-config/platform-config.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';

/**
 * FeeCalculatorModule — Centralized fee calculation service.
 *
 * This module provides the FeeCalculatorService which is the single source
 * of truth for all fee calculations across the platform.
 *
 * Dependencies:
 * - PlatformConfigModule: for reading fee toggles and values
 * - SubscriptionsModule: for checking PRO subscription status
 *
 * Exports:
 * - FeeCalculatorService: for use in bookings, teams, matchmaking modules
 */
@Module({
  imports: [PlatformConfigModule, SubscriptionsModule],
  providers: [FeeCalculatorService],
  exports: [FeeCalculatorService],
})
export class FeeCalculatorModule {}

// Made with Bob