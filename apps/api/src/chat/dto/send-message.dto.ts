import { IsString, IsNotEmpty, IsUUID, MaxLength } from 'class-validator';

/**
 * DTO for sending a chat message.
 * 
 * Used by the Socket.io gateway to validate incoming message events.
 */
export class SendMessageDto {
  @IsUUID()
  @IsNotEmpty()
  matchRequestId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  body: string;
}

// Made with Bob