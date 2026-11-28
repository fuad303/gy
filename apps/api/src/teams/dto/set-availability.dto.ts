import { IsEnum } from 'class-validator';

/**
 * SetAvailabilityDto — DTO for setting team availability.
 * 
 * Validation:
 * - availability: must be 'AVAILABLE' or 'UNAVAILABLE'
 */
export class SetAvailabilityDto {
  @IsEnum(['AVAILABLE', 'UNAVAILABLE'], {
    message: 'Availability must be either AVAILABLE or UNAVAILABLE',
  })
  availability: 'AVAILABLE' | 'UNAVAILABLE';
}

// Made with Bob