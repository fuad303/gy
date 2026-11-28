import { IsBoolean, IsOptional, IsNumber, Min, ValidateIf } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO for admin approval of club registration request.
 * Admin decides per-request whether to require a registration fee.
 */
export class ApproveRegistrationDto {
  @IsBoolean()
  registrationFeeRequired: boolean;

  @ValidateIf((o) => o.registrationFeeRequired === true)
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  registrationFeeAfn?: number;
}

// Made with Bob