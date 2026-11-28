import { Injectable, Inject } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { Subscription, SubscriptionTier } from '../generated/prisma/client.js';
import type { ISubscriptionsRepo } from './repo/subscriptions.repo.js';
import { SUBSCRIPTIONS_REPO } from './repo/subscriptions.repo.js';

@Injectable()
export class SubscriptionsService {
  constructor(@Inject(SUBSCRIPTIONS_REPO) private readonly repo: ISubscriptionsRepo) {}

  /**
   * Check if user has an active PRO subscription.
   * Revenue Model v2: Only PRO tier exists (PLUS removed).
   *
   * Note: Expiry is now handled by subscription-expiry.job.ts (runs every 5 minutes).
   * This method only checks the status field - no lazy expiry logic.
   */
  async hasActiveTier(userId: string, requiredTier: SubscriptionTier): Promise<boolean> {
    // Revenue Model v2: Only PRO tier exists
    if (requiredTier !== 'PRO') {
      throw new Error(`Invalid tier: ${requiredTier}. Only PRO tier is supported.`);
    }

    const activeSub = await this.repo.findActiveByUserId(userId);
    if (!activeSub) return false;

    return activeSub.tier === 'PRO';
  }

  /**
   * Get user's current active subscription.
   *
   * Note: Expiry is now handled by subscription-expiry.job.ts (runs every 5 minutes).
   * This method only checks the status field - no lazy expiry logic.
   */
  async getMySubscription(userId: string): Promise<Subscription | null> {
    return this.repo.findActiveByUserId(userId);
  }

  /**
   * Expire all subscriptions that have passed their expiresAt date.
   * Called by the subscription-expiry cron job every 5 minutes.
   * Returns the number of subscriptions expired.
   */
  async expireSubscriptions(): Promise<number> {
    const expiredSubs = await this.repo.findExpiredActive();
    if (expiredSubs.length === 0) return 0;

    const ids = expiredSubs.map(sub => sub.id);
    return this.repo.batchUpdateToExpired(ids);
  }

  /**
   * Get user's subscription history (all subscriptions)
   */
  async getMySubscriptionHistory(userId: string): Promise<Subscription[]> {
    return this.repo.findAllByUserId(userId);
  }

  /**
   * Create a new subscription after successful payment.
   * Duration is 30 days from startedAt.
   * CRITICAL: Uses UTC for all date operations (Rule 11).
   * Revenue Model v2: Only PRO tier is supported.
   */
  async createFromPayment(
    userId: string,
    tier: SubscriptionTier,
    amountPaidAfn: Prisma.Decimal,
    gatewayName?: string,
    transactionId?: string,
  ): Promise<Subscription> {
    // Revenue Model v2: Only PRO tier exists
    if (tier !== 'PRO') {
      throw new Error(`Invalid tier: ${tier}. Only PRO tier is supported.`);
    }

    // Use UTC for all date operations (Rule 11)
    const startedAt = new Date();
    // Add 30 days using millisecond arithmetic (UTC-safe)
    const expiresAt = new Date(startedAt.getTime() + 30 * 24 * 60 * 60 * 1000);

    return this.repo.create(
      userId,
      tier,
      startedAt,
      expiresAt,
      amountPaidAfn,
      gatewayName,
      transactionId,
    );
  }

  /**
   * Admin: Manually grant a PRO subscription to a user.
   * Used for promotions, support cases, or manual grants.
   * Duration is 30 days from now.
   * CRITICAL: Uses UTC for all date operations (Rule 11).
   */
  async adminGrantSubscription(
    userId: string,
    durationDays: number = 30,
  ): Promise<Subscription> {
    // Use UTC for all date operations (Rule 11)
    const startedAt = new Date();
    // Add duration days using millisecond arithmetic (UTC-safe)
    const expiresAt = new Date(startedAt.getTime() + durationDays * 24 * 60 * 60 * 1000);

    return this.repo.create(
      userId,
      'PRO',
      startedAt,
      expiresAt,
      new Prisma.Decimal(0), // No payment for manual grants
      'ADMIN_GRANT',
      undefined,
    );
  }

  /**
   * Admin: Manually revoke (expire) a user's active subscription.
   * Used for support cases or policy violations.
   */
  async adminRevokeSubscription(userId: string): Promise<Subscription | null> {
    const activeSub = await this.repo.findActiveByUserId(userId);
    if (!activeSub) return null;

    return this.repo.updateStatus(activeSub.id, 'EXPIRED');
  }
}

// Made with Bob