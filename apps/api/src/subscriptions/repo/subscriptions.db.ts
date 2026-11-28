import { Injectable } from '@nestjs/common';
import type { Subscription, SubscriptionTier, SubscriptionStatus, Prisma } from '../../generated/prisma/client.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import type { ISubscriptionsRepo } from './subscriptions.repo.js';

@Injectable()
export class SubscriptionsDb implements ISubscriptionsRepo {
  constructor(private readonly db: DbService) {}

  async create(
    userId: string,
    tier: SubscriptionTier,
    startedAt: Date,
    expiresAt: Date,
    amountPaidAfn: Prisma.Decimal,
    gatewayName?: string,
    transactionId?: string,
  ): Promise<Subscription> {
    try {
      return await this.db.subscription.create({
        data: {
          userId,
          tier,
          startedAt,
          expiresAt,
          amountPaidAfn,
          gatewayName,
          transactionId,
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Subscription' });
    }
  }

  async findActiveByUserId(userId: string): Promise<Subscription | null> {
    try {
      return await this.db.subscription.findFirst({
        where: { userId, status: 'ACTIVE' },
        orderBy: { expiresAt: 'desc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Subscription' });
    }
  }

  async findAllByUserId(userId: string): Promise<Subscription[]> {
    try {
      return await this.db.subscription.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Subscription' });
    }
  }

  async updateStatus(id: string, status: SubscriptionStatus): Promise<Subscription> {
    try {
      return await this.db.subscription.update({
        where: { id },
        data: { status },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Subscription',
        onNotFound: 'Subscription not found',
      });
    }
  }

  async findExpiredActive(): Promise<Subscription[]> {
    try {
      const now = new Date();
      return await this.db.subscription.findMany({
        where: {
          status: 'ACTIVE',
          expiresAt: { lt: now },
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Subscription' });
    }
  }

  async batchUpdateToExpired(ids: string[]): Promise<number> {
    try {
      if (ids.length === 0) return 0;
      
      const result = await this.db.subscription.updateMany({
        where: { id: { in: ids } },
        data: { status: 'EXPIRED' },
      });
      
      return result.count;
    } catch (error) {
      handlePrismaError(error, { entity: 'Subscription' });
    }
  }
}

// Made with Bob