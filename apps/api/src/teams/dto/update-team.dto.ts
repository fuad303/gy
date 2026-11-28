import { IsString, Length, IsOptional } from 'class-validator';

/**
 * UpdateTeamDto — DTO for updating team information.
 * 
 * All fields are optional.
 * Validation:
 * - name: 1-60 characters (if provided)
 */
export class UpdateTeamDto {
  @IsOptional()
  @IsString()
  @Length(1, 60, { message: 'Team name must be between 1 and 60 characters' })
  name?: string;
}

// Made with Bob