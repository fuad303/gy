import { IsString, Length, IsOptional, IsUrl, IsUUID } from 'class-validator';

export class CreateRegistrationRequestDto {
  @IsString()
  @Length(1, 100)
  name: string;

  @IsString()
  @Length(1, 1000)
  description: string;

  @IsString()
  @Length(1, 200)
  location: string;

  @IsUUID()
  cityId: string;

  @IsOptional()
  @IsUrl()
  googleMapsLink?: string;
}

// Made with Bob
