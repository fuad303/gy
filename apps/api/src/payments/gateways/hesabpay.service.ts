import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError } from 'axios';
import { Prisma } from '../../generated/prisma/client.js';
import { IPaymentGateway } from '../interfaces/payment-gateway.interface.js';

/**
 * HesabPay payment gateway implementation.
 *
 * Real integration with the HesabPay API (https://api.hesab.com):
 * - initiate() creates a hosted checkout session via
 *   POST /api/v1/payment/create-session and returns the hosted payment URL.
 * - The customer is redirected back to our callback URL with a
 *   `?data=<json>` payload containing { success, message, transaction_id }.
 * - verify() validates that redirect payload. HesabPay does not expose a
 *   server-side transaction-status endpoint, so the redirect payload is the
 *   verification source for the callback flow; the amount is guaranteed by
 *   the session created server-side for the exact booking total.
 *
 * Required env vars:
 * - HESABPAY_API_KEY   (from https://developers.hesab.com)
 * - HESABPAY_BASE_URL  (optional, defaults to https://api.hesab.com)
 */
@Injectable()
export class HesabPayService implements IPaymentGateway {
  private readonly logger = new Logger(HesabPayService.name);
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('HESABPAY_API_KEY') || '';
    this.baseUrl =
      this.configService.get<string>('HESABPAY_BASE_URL') ||
      'https://api.hesab.com';

    if (!this.apiKey) {
      this.logger.warn(
        'HESABPAY_API_KEY not configured - gateway will not work in production',
      );
    }
  }

  async initiate(
    amountAfn: Prisma.Decimal,
    bookingId: string,
    callbackUrl: string,
  ): Promise<{ checkoutUrl: string; transactionId: string }> {
    this.logger.log(
      `Initiating HesabPay payment: ${amountAfn.toString()} AFN for booking ${bookingId}`,
    );

    if (!this.apiKey) {
      throw new BadRequestException('HesabPay is not configured');
    }

    // HesabPay redirects the customer back with a GET request carrying
    // ?data=<json>. We append our booking reference so the callback can
    // locate the booking even though the gateway transaction id differs
    // from the session id.
    const successUrl = `${callbackUrl}?bookingId=${bookingId}`;
    const failureUrl = `${callbackUrl}?bookingId=${bookingId}&failed=1`;

    try {
      const response = await axios.post(
        `${this.baseUrl}/api/v1/payment/create-session`,
        {
          items: [
            {
              id: bookingId,
              name: 'Futsal slot booking',
              price: amountAfn.toNumber(),
              quantity: 1,
            },
          ],
          redirectSuccessUrl: successUrl,
          redirectFailureUrl: failureUrl,
        },
        {
          headers: {
            Authorization: `API-KEY ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 15000,
        },
      );

      const data = response.data?.data ?? response.data ?? {};
      const checkoutUrl =
        data.payment_url ?? data.paymentUrl ?? data.url ?? data.checkout_url;
      const transactionId =
        data.session_id ?? data.sessionId ?? data.id ?? data.sessionID;

      if (!checkoutUrl || !transactionId) {
        this.logger.error(
          `HesabPay create-session returned unexpected payload: ${JSON.stringify(response.data)}`,
        );
        throw new BadRequestException('Payment gateway returned an invalid response');
      }

      return { checkoutUrl, transactionId };
    } catch (error) {
      if (error instanceof AxiosError) {
        this.logger.error(
          `HesabPay create-session failed: ${error.response?.status} ${JSON.stringify(error.response?.data)}`,
        );
      }
      throw new BadRequestException('Failed to initiate HesabPay payment');
    }
  }

  async verify(
    transactionId: string,
    payload?: unknown,
  ): Promise<{ success: boolean; paidAmountAfn: Prisma.Decimal | null }> {
    this.logger.log(`Verifying HesabPay payment: ${transactionId}`);

    // The callback payload is the `data` query param (URL-encoded JSON) or an
    // already-parsed object: { success, message, transaction_id }.
    const data = this.parsePayload(payload);
    if (!data) {
      throw new BadRequestException('Missing HesabPay callback payload');
    }

    const gatewayTransactionId =
      data.transaction_id ?? data.transactionId ?? null;
    const success = data.success === true || data.status === 'success';

    if (gatewayTransactionId && gatewayTransactionId !== transactionId) {
      this.logger.warn(
        `HesabPay transaction id mismatch: expected ${transactionId}, got ${gatewayTransactionId}`,
      );
      return { success: false, paidAmountAfn: null };
    }

    return { success, paidAmountAfn: null };
  }

  private parsePayload(payload: unknown): Record<string, any> | null {
    if (!payload) return null;
    if (typeof payload === 'object') return payload as Record<string, any>;
    if (typeof payload !== 'string') return null;

    try {
      const parsed = JSON.parse(payload);
      // Redirect payload may be nested under a `data` key
      return parsed?.data && typeof parsed.data === 'object'
        ? parsed.data
        : parsed;
    } catch {
      return null;
    }
  }
}

// Made with Bob
