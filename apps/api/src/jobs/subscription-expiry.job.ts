import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SubscriptionsService } from '../subscriptions/subscriptions.service.js';

/**
 * Subscription expiry cron job (Revenue Model v2).
 *
 * Runs every 5 minutes to expire subscriptions that have passed their expiresAt date.
 * This replaces the lazy-expiry pattern in SubscriptionsService.hasActiveTier().
 *
 * Revenue Model v2: Only PRO tier exists (PLUS removed).
 *
 * Architecture:
 * - Uses @nestjs/schedule for cron scheduling
 * - Queries via SubscriptionsService (follows Rule 3 - no direct repo access)
 * - Batch updates expired subscriptions for efficiency
 * - Job must not throw errors (catches and logs instead)
 *
 * Benefits over lazy expiry:
 * - No DB write side-effect on read path (better performance)
 * - No TOCTOU window (subscriptions expire atomically)
 * - Centralized expiry logic (easier to maintain)
 */
@Injectable()
export class SubscriptionExpiryJob {
  private readonly logger = new Logger(SubscriptionExpiryJob.name);

  constructor(
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  /**
   * Runs every 5 minutes.
   * Finds all ACTIVE subscriptions where expiresAt < NOW() and marks them as EXPIRED.
   * Revenue Model v2: Only PRO tier exists, but job handles all tiers for backward compatibility.
   */
  @Cron('*/5 * * * *') // Every 5 minutes
  async handleSubscriptionExpiry(): Promise<void> {
    try {
      this.logger.debug('Running subscription expiry job...');

      // Expire subscriptions via service
      const expiredCount = await this.subscriptionsService.expireSubscriptions();

      if (expiredCount === 0) {
        this.logger.debug('No expired subscriptions to process');
      } else {
        this.logger.log(`Expired ${expiredCount} subscription(s)`);
      }
    } catch (error: unknown) {
      // Log error but do not throw — job must not crash the process
      const message = error instanceof Error ? error.message : 'Unknown error';
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `Subscription expiry job failed: ${message}`,
        stack,
      );
    }
  }
}

// Made with Bob