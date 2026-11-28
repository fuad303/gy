import { IsString, IsOptional, IsEnum, IsUUID, MinLength, MaxLength } from 'class-validator';
import { Language } from '../../generated/prisma/client.js';

// ─────────────────────────────────────────────────────────────────────────────
// UPDATE PROFILE DTO
//
// Used by authenticated users to update their own profile.
// All fields are optional — only provided fields will be updated.
// ─────────────────────────────────────────────────────────────────────────────

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsEnum(Language)
  preferredLanguage?: Language;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  fcmToken?: string;

  @IsOptional()
  @IsUUID()
  cityId?: string;
}

// Made with Bob
