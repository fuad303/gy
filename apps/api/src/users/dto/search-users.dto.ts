import { IsString, MinLength, MaxLength } from 'class-validator';

// ─────────────────────────────────────────────────────────────────────────────
// SEARCH USERS DTO
//
// Used for team invite player search functionality.
// Searches by name (case-insensitive) among ACTIVE users only.
// ─────────────────────────────────────────────────────────────────────────────

export class SearchUsersDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  q: string;
}

// Made with Bob
