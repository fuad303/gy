import { Prisma } from '../../generated/prisma/client.js';

/**
 * Payment gateway interface.
 * All payment gateways (HesabPay, ePay) must implement this interface.
 * 
 * Design:
 * - All amounts are in AFN (Afghan Afghani) as Prisma.Decimal
 * - initiate() returns a checkout URL for the player to complete payment
 * - verify() confirms the payment was successful and returns the paid amount
 */
export interface IPaymentGateway {
  /**
   * Initiate a payment transaction.
   * 
   * @param amountAfn - Amount to charge in AFN
   * @param bookingId - Booking ID for reference
   * @param callbackUrl - URL for the gateway to redirect back to after payment
   * @returns Checkout URL and transaction ID
   */
  initiate(
    amountAfn: Prisma.Decimal,
    bookingId: string,
    callbackUrl: string,
  ): Promise<{ checkoutUrl: string; transactionId: string }>;

  /**
   * Verify a payment transaction.
   *
   * @param transactionId - Transaction/session ID returned by initiate()
   * @param payload - Optional raw callback payload from the gateway
   *   (redirect query data or webhook body). Gateways without a server-side
   *   status endpoint use this to confirm the payment result.
   * @returns Payment verification result. paidAmountAfn is null when the
   *   gateway cannot report the settled amount (amount was fixed at
   *   session creation instead).
   * @throws Error if verification fails
   */
  verify(
    transactionId: string,
    payload?: unknown,
  ): Promise<{ success: boolean; paidAmountAfn: Prisma.Decimal | null }>;
}

// Made with Bob
