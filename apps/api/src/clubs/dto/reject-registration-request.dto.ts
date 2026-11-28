import { IsString, Length } from 'class-validator';

export class RejectRegistrationRequestDto {
  @IsString()
  @Length(1, 500)
  reason: string;
}

// Made with Bob
