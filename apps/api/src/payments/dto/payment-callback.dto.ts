import { IsEnum, IsString } from 'class-validator';

/**
 * DTO for payment gateway callback.
 * Received when the payment gateway redirects back to our callback URL.
 */
export class PaymentCallbackDto {
  @IsString({ message: 'transactionId must be a string' })
  transactionId: string;

  @IsEnum(['hesabpay', 'epay'], {
    message: 'gateway must be either hesabpay or epay',
  })
  gateway: 'hesabpay' | 'epay';

  @IsString({ message: 'status must be a string' })
  status: string;
}

// Made with Bob
