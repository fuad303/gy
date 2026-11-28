import { IsBoolean, IsOptional, IsString } from 'class-validator';

/**
 * DTO for updating platform configuration.
 * Both fields are optional to allow partial updates.
 */
export class UpdateConfigDto {
  @IsOptional()
  @IsString()
  value?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// Made with Bob
