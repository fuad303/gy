import { IsString, Length, IsUUID } from 'class-validator';

/**
 * CreateTeamDto — DTO for creating a new team.
 * 
 * Validation:
 * - name: 1-60 characters
 * - cityId: valid UUID
 */
export class CreateTeamDto {
  @IsString()
  @Length(1, 60, { message: 'Team name must be between 1 and 60 characters' })
  name: string;

  @IsUUID('4', { message: 'City ID must be a valid UUID' })
  cityId: string;
}

// Made with Bob