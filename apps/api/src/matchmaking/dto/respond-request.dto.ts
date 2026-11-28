import { IsBoolean } from 'class-validator';

/**
 * DTO for responding to a match request (accept or reject).
 */
export class RespondRequestDto {
  @IsBoolean()
  accept: boolean;
}

// Made with Bob