import { IsEnum, IsUUID } from 'class-validator';

/**
 * DTO for initiating a payment.
 * Used when a player starts the payment flow for a booking.
 */
export class InitiatePaymentDto {
  @IsEnum(['hesabpay', 'epay'], {
    message: 'gateway must be either hesabpay or epay',
  })
  gateway: 'hesabpay' | 'epay';

  @IsUUID('4', { message: 'bookingId must be a valid UUID' })
  bookingId: string;
}

// Made with Bob
