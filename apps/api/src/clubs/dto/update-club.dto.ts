import { IsString, Length, IsOptional, IsUrl } from 'class-validator';

export class UpdateClubDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(1, 1000)
  description?: string;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  location?: string;

  @IsOptional()
  @IsUrl()
  googleMapsLink?: string;
}

// Made with Bob
