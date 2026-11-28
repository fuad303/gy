import { IsUUID, IsOptional } from 'class-validator';

/**
 * DTO for getting available teams for matchmaking.
 * Excludes a specific team from the results.
 */
export class GetAvailableTeamsDto {
  @IsOptional()
  @IsUUID()
  excludeTeamId?: string;
}

// Made with Bob