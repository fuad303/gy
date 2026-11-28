import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { ClubCutType, UserFeeType } from '../generated/prisma/client.js';
import { PlatformConfigService } from '../platform-config/platform-config.service.js';
import { SubscriptionsService } from '../subscriptions/subscriptions.service.js';
import { calculateFee } from '../utils/money.helper.js';

/**
 * FeeCalculatorService — Centralized fee calculation logic.
 *
 * Architecture (AGENTS.md Rule 7):
 * - Single source of truth for all fee calculations
 * - Reads live config from PlatformConfigService (Redis-cached)
 * - Checks subscription status via SubscriptionsService
 * - All services MUST use this service for fee logic — never inline
 *
 * Golden Rules:
 * - PRO subscribers: user fees are waived, club cut still applies
 * - Club cut applies to the amount actually paid online (deposit or full)
 * - User fee applies to the amount actually paid online (deposit or full)
 * - All monetary calculations use Prisma.Decimal — never raw JS numbers
 */
@Injectable()
export class FeeCalculatorService {
  constructor(
    private readonly platformConfig: PlatformConfigService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  /**
   * Returns true if the user has an active PRO subscription.
   * Single source of truth — all services call this, never inline.
   *
   * @param userId - The user ID to check
   * @returns true if user has active PRO subscription
   */
  async isProSubscriber(userId: string): Promise<boolean> {
    return this.subscriptionsService.hasActiveTier(userId, 'PRO');
  }

  /**
   * Calculate the user platform fee for a booking.
   * Returns zero (waived) if:
   *   - userFeeActive = false, OR
   *   - user is an active PRO subscriber
   *
   * @param userId - The user making the booking
   * @param baseAmountAfn - The amount being paid (deposit or full slot price)
   * @returns { feeAfn, waived, feeType, feeValue } - fee details for snapshot
   */
  async calculateUserFee(
    userId: string,
    baseAmountAfn: Prisma.Decimal,
  ): Promise<{
    feeAfn: Prisma.Decimal;
    waived: boolean;
    feeType: UserFeeType;
    feeValue: Prisma.Decimal;
  }> {
    // Check if user fee is active globally
    const feeActive = await this.platformConfig.isActive('user_fee_active');
    if (!feeActive) {
      return {
        feeAfn: new Prisma.Decimal(0),
        waived: true,
        feeType: 'FLAT',
        feeValue: new Prisma.Decimal(0),
      };
    }

    // Check if user is PRO subscriber (fee waived for PRO)
    const isPro = await this.isProSubscriber(userId);
    if (isPro) {
      // Still need to return the config values for snapshot, but fee is waived
      const feeTypeStr = await this.platformConfig.getValue('user_fee_type');
      const feeValueStr = await this.platformConfig.getValue('user_fee_value');
      return {
        feeAfn: new Prisma.Decimal(0),
        waived: true,
        feeType: feeTypeStr as UserFeeType,
        feeValue: new Prisma.Decimal(feeValueStr),
      };
    }

    // Calculate fee for non-PRO users
    const feeTypeStr = await this.platformConfig.getValue('user_fee_type');
    const feeValueStr = await this.platformConfig.getValue('user_fee_value');
    const feeType = feeTypeStr as UserFeeType;
    const feeValue = new Prisma.Decimal(feeValueStr);

    const feeAfn = calculateFee(baseAmountAfn, feeType, feeValue);

    return {
      feeAfn,
      waived: false,
      feeType,
      feeValue,
    };
  }

  /**
   * Calculate the platform cut owed from the club for a given booking amount.
   * Reads cutType and cutValue directly from the club record.
   * Returns zero if club.cutActive = false.
   *
   * @param club - Club record with { cutType, cutValue, cutActive }
   * @param amountAfn - The amount actually paid online (deposit or full)
   * @returns { cutAfn } - the platform cut amount
   */
  calculateClubCut(
    club: { cutType: ClubCutType; cutValue: Prisma.Decimal; cutActive: boolean },
    amountAfn: Prisma.Decimal,
  ): { cutAfn: Prisma.Decimal } {
    if (!club.cutActive) {
      return { cutAfn: new Prisma.Decimal(0) };
    }

    const cutAfn = calculateFee(amountAfn, club.cutType, club.cutValue);
    return { cutAfn };
  }

  /**
   * Returns true if online payment (HesabPay / ePay) is currently enabled.
   * Reads `online_payment_active` from PlatformConfig.
   *
   * @returns true if online payment is enabled
   */
  async isOnlinePaymentEnabled(): Promise<boolean> {
    return this.platformConfig.isActive('online_payment_active');
  }

  /**
   * Get the current subscription price for PRO tier.
   * Reads from PlatformConfig (admin-configurable).
   *
   * @returns The monthly PRO subscription price in AFN
   */
  async getSubscriptionPrice(): Promise<Prisma.Decimal> {
    const priceStr = await this.platformConfig.getValue('subscription_price_afn');
    return new Prisma.Decimal(priceStr);
  }

  /**
   * Check if subscriptions are currently available for purchase.
   * Reads `subscription_active` toggle from PlatformConfig.
   *
   * @returns true if subscriptions can be purchased
   */
  async isSubscriptionActive(): Promise<boolean> {
    return this.platformConfig.isActive('subscription_active');
  }
}

// Made with Bob