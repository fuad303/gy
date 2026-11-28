import type { Subscription, SubscriptionTier, SubscriptionStatus, Prisma } from '../../generated/prisma/client.js';

export const SUBSCRIPTIONS_REPO = 'SUBSCRIPTIONS_REPO';

export interface ISubscriptionsRepo {
  create(
    userId: string,
    tier: SubscriptionTier,
    startedAt: Date,
    expiresAt: Date,
    amountPaidAfn: Prisma.Decimal,
    gatewayName?: string,
    transactionId?: string,
  ): Promise<Subscription>;

  /** Returns the current ACTIVE subscription for the user, or null */
  findActiveByUserId(userId: string): Promise<Subscription | null>;

  /** Returns all subscriptions for a user (for history display) */
  findAllByUserId(userId: string): Promise<Subscription[]>;

  updateStatus(id: string, status: SubscriptionStatus): Promise<Subscription>;

  /**
   * Find all expired subscriptions that are still marked as ACTIVE.
   * Returns subscriptions where:
   * - status = 'ACTIVE'
   * - expiresAt < NOW()
   */
  findExpiredActive(): Promise<Subscription[]>;

  /**
   * Batch update multiple subscriptions to EXPIRED status.
   * Used by the cron job to efficiently expire multiple subscriptions at once.
   */
  batchUpdateToExpired(ids: string[]): Promise<number>;
}

// Made with Bob