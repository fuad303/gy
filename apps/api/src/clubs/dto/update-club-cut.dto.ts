import { IsEnum, IsNumber, IsBoolean, IsOptional, Min, Max, ValidateIf } from 'class-validator';
import { Type } from 'class-transformer';
import { ClubCutType, BookingApprovalMode } from '../../generated/prisma/client.js';

/**
 * DTO for admin to update club revenue configuration.
 * All fields are optional - only provided fields will be updated.
 */
export class UpdateClubCutDto {
  @IsOptional()
  @IsEnum(ClubCutType)
  cutType?: ClubCutType;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @ValidateIf((o) => o.cutType === ClubCutType.PERCENTAGE)
  @Max(100)
  @Type(() => Number)
  cutValue?: number;

  @IsOptional()
  @IsBoolean()
  cutActive?: boolean;

  @IsOptional()
  @IsEnum(BookingApprovalMode)
  bookingApprovalMode?: BookingApprovalMode;
}

// Made with Bob