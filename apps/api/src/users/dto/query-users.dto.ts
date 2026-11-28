import { IsOptional, IsEnum, IsString, MaxLength } from 'class-validator';
import { Role, UserStatus } from '../../generated/prisma/client.js';

// ─────────────────────────────────────────────────────────────────────────────
// QUERY USERS DTO
//
// Admin-only endpoint for filtering and searching users.
// All fields are optional — no filters returns all users.
// ─────────────────────────────────────────────────────────────────────────────

export class QueryUsersDto {
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

// Made with Bob
