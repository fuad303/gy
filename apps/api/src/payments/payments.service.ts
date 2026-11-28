import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { HesabPayService } from './gateways/hesabpay.service.js';
import { EPayService } from './gateways/epay.service.js';
import { PlatformConfigService } from '../platform-config/platform-config.service.js';
import { toDecimal, splitAmount } from '../utils/money.helper.js';

/**
 * Payments service.
 * Handles payment gateway integration and platform fee calculation.
 *
 * Architecture:
 * - Supports multiple payment gateways (HesabPay, ePay)
 * - Platform cut is configurable via PlatformConfigService
 * - All amounts are in AFN (Afghan Afghani) as Prisma.Decimal
 * - Uses splitAmount() from money.helper.ts for fee calculation
 * - callbackUrl is passed in by the caller so this service is reusable
 *   across bookings, subscriptions, club registration fees, etc.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly hesabPayService: HesabPayService,
    private readonly ePayService: EPayService,
    private readonly platformConfigService: PlatformConfigService,
  ) {}

  /**
   * Initiate a payment transaction.
   *
   * The callbackUrl is provided by the caller so this method is reusable
   * for any payment type (booking, subscription, club registration fee, etc.).
   * Each caller constructs the URL for its own callback endpoint.
   *
   * @param gateway      - Payment gateway to use ('hesabpay' | 'epay')
   * @param amountAfn    - Amount to charge in AFN
   * @param referenceId  - Reference ID (bookingId, subscriptionId, etc.)
   * @param callbackUrl  - Full URL the gateway will POST back to after payment
   * @returns Checkout URL and transaction ID
   */
  async initiate(
    gateway: 'hesabpay' | 'epay',
    amountAfn: Prisma.Decimal,
    referenceId: string,
    callbackUrl: string,
  ): Promise<{ checkoutUrl: string; transactionId: string }> {
    this.logger.log(
      `Initiating payment via ${gateway}: ${amountAfn.toString()} AFN (ref: ${referenceId})`,
    );

    const gatewayService = this.getGateway(gateway);
    return gatewayService.initiate(amountAfn, referenceId, callbackUrl);
  }

  /**
   * Verify a payment transaction.
   * 
   * @param gateway - Payment gateway used
   * @param transactionId - Transaction ID from the gateway
   * @returns Payment verification result
   * @throws BadRequestException if verification fails
   */
  async verify(
    gateway: string,
    transactionId: string,
    payload?: unknown,
  ): Promise<{ success: boolean; paidAmountAfn: Prisma.Decimal | null }> {
    this.logger.log(`Verifying payment via ${gateway}: ${transactionId}`);

    if (gateway !== 'hesabpay' && gateway !== 'epay') {
      throw new BadRequestException(`Invalid gateway: ${gateway}`);
    }

    const gatewayService = this.getGateway(gateway);
    const result = await gatewayService.verify(transactionId, payload);

    if (!result.success) {
      throw new BadRequestException('Payment verification failed');
    }

    return result;
  }

  /**
   * Calculate platform cut and club amount from total.
   * 
   * Reads the booking_cut_percent config from PlatformConfigService.
   * If the cut is inactive, returns zero cut.
   * 
   * @param totalAfn - Total booking amount in AFN
   * @returns Platform cut, club amount, and cut percentage
   */
  async calculateSplit(totalAfn: Prisma.Decimal): Promise<{
    platformCutAfn: Prisma.Decimal;
    clubAmountAfn: Prisma.Decimal;
    platformCutPercent: Prisma.Decimal;
  }> {
    const isActive = await this.platformConfigService.isActive(
      'booking_cut_active',
    );

    if (!isActive) {
      this.logger.log('Booking cut is inactive - no platform fee');
      return {
        platformCutAfn: toDecimal(0),
        clubAmountAfn: totalAfn,
        platformCutPercent: toDecimal(0),
      };
    }

    const cutPercentStr = await this.platformConfigService.getValue(
      'booking_cut_percent',
    );
    const cutPercent = toDecimal(cutPercentStr);

    this.logger.log(
      `Calculating split: ${totalAfn.toString()} AFN with ${cutPercent.toString()}% cut`,
    );

    const { platformCutAfn, clubAmountAfn } = splitAmount(totalAfn, cutPercent);

    return {
      platformCutAfn,
      clubAmountAfn,
      platformCutPercent: cutPercent,
    };
  }

  /**
   * Get the appropriate payment gateway service.
   * 
   * @param gateway - Gateway name
   * @returns Gateway service instance
   * @throws BadRequestException if gateway is invalid
   */
  private getGateway(gateway: 'hesabpay' | 'epay') {
    switch (gateway) {
      case 'hesabpay':
        return this.hesabPayService;
      case 'epay':
        return this.ePayService;
      default:
        throw new BadRequestException(`Invalid gateway: ${gateway}`);
    }
  }
}

// Made with Bob
