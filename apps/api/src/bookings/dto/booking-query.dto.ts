import { IsOptional, IsUUID, IsEnum, IsDateString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import type { PaymentStatus } from '../../generated/prisma/client.js';

/**
 * DTO for querying bookings (admin endpoint).
 * 
 * All filters are optional - returns all bookings if no filters provided.
 */
export class BookingQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by player ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  playerId?: string;

  @ApiPropertyOptional({
    description: 'Filter by club ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  clubId?: string;

  @ApiPropertyOptional({
    description: 'Filter by payment method',
    enum: ['ONLINE', 'IN_PERSON'],
  })
  @IsOptional()
  @IsEnum(['ONLINE', 'IN_PERSON'])
  paymentMethod?: 'ONLINE' | 'IN_PERSON';

  @ApiPropertyOptional({
    description: 'Filter by payment status',
    enum: ['PENDING', 'PAID', 'CANCELLED', 'REFUNDED'],
  })
  @IsOptional()
  @IsEnum(['PENDING', 'PAID', 'CANCELLED', 'REFUNDED'])
  paymentStatus?: PaymentStatus;

  @ApiPropertyOptional({
    description: 'Filter by slot start date (from)',
    example: '2026-07-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({
    description: 'Filter by slot start date (to)',
    example: '2026-07-31T23:59:59.999Z',
  })
  @IsOptional()
  @IsDateString()
  to?: string;
}

// Made with Bob
