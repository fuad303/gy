import { IsUUID, IsEnum, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * DTO for creating a booking.
 * 
 * Architecture:
 * - Validates input at controller layer
 * - Service layer handles business logic (slot availability, payment initiation)
 * - Payment gateway is required for ONLINE, ignored for IN_PERSON
 */
export class CreateBookingDto {
  @ApiProperty({
    description: 'ID of the slot to book',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  slotId: string;

  @ApiProperty({
    description: 'Payment method',
    enum: ['ONLINE', 'IN_PERSON'],
    example: 'ONLINE',
  })
  @IsEnum(['ONLINE', 'IN_PERSON'])
  paymentMethod: 'ONLINE' | 'IN_PERSON';

  @ApiPropertyOptional({
    description: 'Payment gateway (required for ONLINE payment)',
    enum: ['hesabpay', 'epay'],
    example: 'hesabpay',
  })
  @IsOptional()
  @IsIn(['hesabpay', 'epay'])
  gateway?: 'hesabpay' | 'epay';
}

// Made with Bob
