import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { PlatformConfigService } from '../platform-config/platform-config.service.js';
import { FeeCalculatorService } from '../fee-calculator/fee-calculator.service.js';
import { toDecimal } from '../utils/money.helper.js';

/**
 * FeatureGateService — Simplified feature access check for team creation and matchmaking.
 *
 * Revenue Model v2 Changes:
 * - Only PRO tier exists (PLUS removed)
 * - Team creation and matchmaking have flat fees (toggle on/off)
 * - PRO subscribers get these features for free
 * - Uses FeeCalculatorService as single source of truth
 *
 * Architecture:
 * - Throws PaymentRequiredException (402) when fee is required
 * - Calling service handles payment initiation
 * - No inline subscription checks — delegates to FeeCalculatorService
 */
@Injectable()
export class FeatureGateService {
  constructor(
    private readonly platformConfig: PlatformConfigService,
    private readonly feeCalculator: FeeCalculatorService,
  ) {}

  /**
   * Assert user can create a team.
   * Throws PaymentRequiredException if fee is required and user is not PRO.
   *
   * Logic:
   * - If team_creation_fee_active = false → allow
   * - If user is PRO subscriber → allow (fee waived)
   * - Otherwise → throw 402 with fee amount
   */
  async assertCanCreateTeam(userId: string): Promise<void> {
    const feeActive = await this.platformConfig.isActive('team_creation_fee_active');
    if (!feeActive) return; // Feature is free for everyone

    const isPro = await this.feeCalculator.isProSubscriber(userId);
    if (isPro) return; // PRO subscribers get it free

    // Non-PRO user, fee required
    const feeAmountStr = await this.platformConfig.getValue('team_creation_fee_afn');
    const feeAmount = toDecimal(feeAmountStr);

    throw new HttpException(
      {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        message: `Team creation requires a payment of ${feeAmount} AFN. Subscribe to PRO to create teams for free.`,
        feeAmount: feeAmount.toString(),
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }

  /**
   * Assert user can send a match request.
   * Throws PaymentRequiredException if fee is required and user is not PRO.
   *
   * Logic:
   * - If matchmaking_fee_active = false → allow
   * - If user is PRO subscriber → allow (fee waived)
   * - Otherwise → throw 402 with fee amount
   */
  async assertCanSendMatchRequest(userId: string): Promise<void> {
    const feeActive = await this.platformConfig.isActive('matchmaking_fee_active');
    if (!feeActive) return; // Feature is free for everyone

    const isPro = await this.feeCalculator.isProSubscriber(userId);
    if (isPro) return; // PRO subscribers get it free

    // Non-PRO user, fee required
    const feeAmountStr = await this.platformConfig.getValue('matchmaking_fee_afn');
    const feeAmount = toDecimal(feeAmountStr);

    throw new HttpException(
      {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        message: `Sending a match request requires a payment of ${feeAmount} AFN. Subscribe to PRO for unlimited match requests.`,
        feeAmount: feeAmount.toString(),
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }
}

// Made with Bob
