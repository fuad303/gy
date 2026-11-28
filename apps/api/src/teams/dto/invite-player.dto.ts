import { IsUUID } from 'class-validator';

/**
 * InvitePlayerDto — DTO for inviting a player to a team.
 * 
 * Validation:
 * - userId: valid UUID
 */
export class InvitePlayerDto {
  @IsUUID('4', { message: 'User ID must be a valid UUID' })
  userId: string;
}

// Made with Bob