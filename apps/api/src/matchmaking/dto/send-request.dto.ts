import { IsUUID } from 'class-validator';

/**
 * DTO for sending a match request to another team.
 */
export class SendRequestDto {
  @IsUUID()
  requestingTeamId: string;

  @IsUUID()
  targetTeamId: string;
}

// Made with Bob