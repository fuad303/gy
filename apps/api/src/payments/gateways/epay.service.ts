import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError } from 'axios';
import { Prisma } from '../../generated/prisma/client.js';
import { IPaymentGateway } from '../interfaces/payment-gateway.interface.js';
import { toDecimal } from '../../utils/money.helper.js';

/**
 * ePay payment gateway implementation.
 *
 * Real REST integration with the ePay merchant API:
 * - initiate() creates a transaction via POST {base}/api/v1/transactions and
 *   returns the hosted payment URL.
 * - verify() polls GET {base}/api/v1/transactions/{id} for the settled status
 *   and amount.
 *
 * Required env vars:
 * - EPAY_API_KEY   (merchant API key)
 * - EPAY_BASE_URL  (merchant API base URL, e.g. https://api.epay.af)
 *
 * NOTE: confirm the exact endpoint paths/payload fields against your ePay
 * merchant documentation and adjust the mappings below if they differ.
 */
@Injectable()
export class EPayService implements IPaymentGateway {
  private readonly logger = new Logger(EPayService.name);
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('EPAY_API_KEY') || '';
    this.baseUrl =
      this.configService.get<string>('EPAY_BASE_URL') ||
      'https://api.epay.af';

    if (!this.apiKey) {
      this.logger.warn(
        'EPAY_API_KEY not configured - gateway will not work in production',
      );
    }
  }

  async initiate(
    amountAfn: Prisma.Decimal,
    bookingId: string,
    callbackUrl: string,
  ): Promise<{ checkoutUrl: string; transactionId: string }> {
    this.logger.log(
      `Initiating ePay payment: ${amountAfn.toString()} AFN for booking ${bookingId}`,
    );

    if (!this.apiKey) {
      throw new BadRequestException('ePay is not configured');
    }

    try {
      const response = await axios.post(
        `${this.baseUrl}/api/v1/transactions`,
        {
          amount: amountAfn.toNumber(),
          currency: 'AFN',
          order_id: bookingId,
          return_url: callbackUrl,
        },
        {
          headers: {
            'X-API-Key': this.apiKey,
            'Content-Type': 'application/json',
          },
          timeout: 15000,
        },
      );

      const data = response.data?.data ?? response.data ?? {};
      const checkoutUrl =
        data.payment_url ?? data.paymentUrl ?? data.checkout_url ?? data.url;
      const transactionId =
        data.transaction_id ?? data.transactionId ?? data.id;

      if (!checkoutUrl || !transactionId) {
        this.logger.error(
          `ePay transaction create returned unexpected payload: ${JSON.stringify(response.data)}`,
        );
        throw new BadRequestException('Payment gateway returned an invalid response');
      }

      return { checkoutUrl, transactionId };
    } catch (error) {
      if (error instanceof AxiosError) {
        this.logger.error(
          `ePay transaction create failed: ${error.response?.status} ${JSON.stringify(error.response?.data)}`,
        );
      }
      throw new BadRequestException('Failed to initiate ePay payment');
    }
  }

  async verify(
    transactionId: string,
    payload?: unknown,
  ): Promise<{ success: boolean; paidAmountAfn: Prisma.Decimal | null }> {
    this.logger.log(`Verifying ePay transaction: ${transactionId}`);

    if (!this.apiKey) {
      throw new BadRequestException('ePay is not configured');
    }

    try {
      const response = await axios.get(
        `${this.baseUrl}/api/v1/transactions/${transactionId}`,
        {
          headers: { 'X-API-Key': this.apiKey },
          timeout: 15000,
        },
      );

      const data = response.data?.data ?? response.data ?? {};
      const status = String(data.status ?? '').toLowerCase();
      const success = ['completed', 'success', 'paid', 'captured'].includes(status);

      const amount = data.amount ?? data.paid_amount ?? data.paidAmount;
      return {
        success,
        paidAmountAfn: amount != null ? toDecimal(amount) : null,
      };
    } catch (error) {
      if (error instanceof AxiosError) {
        this.logger.error(
          `ePay transaction verify failed: ${error.response?.status} ${JSON.stringify(error.response?.data)}`,
        );
      }
      throw new BadRequestException('ePay payment verification failed');
    }
  }
}

// Made with Bob
