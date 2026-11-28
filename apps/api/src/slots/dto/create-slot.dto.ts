import { IsString, IsInt, Min, Max, Matches, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * DTO for activating a new slot (Revenue Model v2).
 * Club owner provides: date (YYYY-MM-DD), startHour (0-23), price in AFN, and optional deposit percentage.
 */
export class CreateSlotDto {
  /**
   * Date in YYYY-MM-DD format.
   * Example: "2026-07-15"
   */
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date: string;

  /**
   * Start hour (0-23).
   * Slot duration is always 1 hour.
   * Example: 8 means 08:00-09:00
   */
  @IsInt()
  @Min(0)
  @Max(23)
  @Transform(({ value }) => parseInt(value, 10))
  startHour: number;

  /**
   * Price in Afghan Afghani (AFN) as a decimal string.
   * Example: "1200.00" or "1200"
   * Will be converted to Prisma.Decimal in the service layer.
   */
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, {
    message: 'priceAfn must be a valid decimal number (e.g., "1200" or "1200.50")',
  })
  priceAfn: string;

  /**
   * Revenue Model v2: Deposit percentage (0-100).
   * If set, players must pay this percentage online, remainder at venue.
   * Example: 50 means 50% deposit required online.
   * Default: 0 (full payment online or full payment in-person)
   */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  @Transform(({ value }) => (value !== undefined ? parseInt(value, 10) : 0))
  depositPercent?: number;
}

// Made with Bob