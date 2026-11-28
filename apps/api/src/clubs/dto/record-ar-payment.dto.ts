import { IsNumber, IsString, IsOptional, Min, Length } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for admin to record an AR payment from a club.
 * Payment is allocated to oldest unsettled AR entries first.
 */
export class RecordArPaymentDto {
  @IsNumber()
  @Min(0.01)
  @Type(() => Number)
  amountAfn: number;

  @IsOptional()
  @IsString()
  @Length(1, 500)
  note?: string;
}

// Made with Bob