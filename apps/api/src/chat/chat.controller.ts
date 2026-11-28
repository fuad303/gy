import { Controller, Get, Param } from '@nestjs/common';
import { ChatService } from './chat.service.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { ChatMessageWithSender } from './repo/chat.repo.js';

/**
 * ChatController — REST API for chat operations.
 *
 * Provides HTTP endpoints for:
 * - Fetching chat message history
 *
 * Note: Real-time messaging is handled by ChatGateway (Socket.io),
 * not by this controller. This controller is for HTTP-based operations only.
 *
 * Authentication: AuthGuard is applied globally via APP_GUARD in app.module.ts
 */
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  /**
   * GET /chat/:matchRequestId/messages
   * 
   * Fetch chat message history for a match request.
   * Returns last 100 messages in chronological order.
   * 
   * @throws NotFoundException if match request not found
   * @throws ForbiddenException if user is not a member of either team
   * @throws ForbiddenException if match request is not ACCEPTED
   */
  @Get(':matchRequestId/messages')
  async getMessages(
    @Param('matchRequestId') matchRequestId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ChatMessageWithSender[]> {
    return this.chatService.getHistory(matchRequestId, userId);
  }
}

// Made with Bob