import { IsBoolean } from 'class-validator';

/**
 * RespondInviteDto — DTO for responding to a team invitation.
 * 
 * Validation:
 * - accept: boolean (true = accept, false = reject)
 */
export class RespondInviteDto {
  @IsBoolean({ message: 'Accept must be a boolean value' })
  accept: boolean;
}

// Made with Bob