import {
  Injectable,
  Inject,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { ChatRepo, ChatMessageWithSender } from './repo/chat.repo.js';
import { CHAT_REPO } from './repo/chat.repo.js';
import { MatchmakingService } from '../matchmaking/matchmaking.service.js';
import { assertFound } from '../utils/status.helper.js';

/**
 * ChatService — Business logic for team chat.
 * 
 * Key features:
 * - Message history retrieval with access control
 * - Message persistence with sender validation
 * - Access control: only members of matched teams can access chat
 * 
 * Business rules:
 * - Chat is only available for ACCEPTED match requests
 * - Only members of the two matched teams can send/read messages
 * - Messages are limited to last 100 for performance
 */
@Injectable()
export class ChatService {
  constructor(
    @Inject(CHAT_REPO)
    private readonly repo: ChatRepo,
    private readonly matchmakingService: MatchmakingService,
  ) {}

  /**
   * Get chat history for a match request.
   * 
   * Flow:
   * 1. Verify match request exists
   * 2. Verify match request is ACCEPTED (chat only available after acceptance)
   * 3. Verify user has access (member of either team)
   * 4. Return last 100 messages ordered by sentAt ascending
   * 
   * @throws NotFoundException if match request not found
   * @throws ForbiddenException if user is not a member of either team
   * @throws ForbiddenException if match request is not ACCEPTED
   */
  async getHistory(matchRequestId: string, userId: string): Promise<ChatMessageWithSender[]> {
    // Verify match request exists
    const matchRequest = await this.matchmakingService.getById(matchRequestId);
    assertFound(matchRequest, 'MatchRequest', matchRequestId);

    // Verify match is ACCEPTED (chat only available after acceptance)
    if (matchRequest.status !== 'ACCEPTED') {
      throw new ForbiddenException(
        'Chat is only available for accepted match requests',
      );
    }

    // Verify user has access
    const hasAccess = await this.repo.canAccess(matchRequestId, userId);
    if (!hasAccess) {
      throw new ForbiddenException(
        'You do not have access to this chat room',
      );
    }

    // Return message history
    return this.repo.findMessages(matchRequestId);
  }

  /**
   * Save a new chat message.
   * 
   * Flow:
   * 1. Verify match request exists
   * 2. Verify match request is ACCEPTED
   * 3. Verify user has access (member of either team)
   * 4. Save message to database
   * 
   * Note: Broadcasting to Socket.io room is handled by the gateway,
   * not by this service. This service only handles persistence.
   * 
   * @throws NotFoundException if match request not found
   * @throws ForbiddenException if user is not a member of either team
   * @throws ForbiddenException if match request is not ACCEPTED
   */
  async saveMessage(
    matchRequestId: string,
    senderId: string,
    body: string,
  ): Promise<ChatMessageWithSender> {
    // Verify match request exists
    const matchRequest = await this.matchmakingService.getById(matchRequestId);
    assertFound(matchRequest, 'MatchRequest', matchRequestId);

    // Verify match is ACCEPTED
    if (matchRequest.status !== 'ACCEPTED') {
      throw new ForbiddenException(
        'Chat is only available for accepted match requests',
      );
    }

    // Verify user has access
    const hasAccess = await this.repo.canAccess(matchRequestId, senderId);
    if (!hasAccess) {
      throw new ForbiddenException(
        'You do not have access to this chat room',
      );
    }

    // Save message
    return this.repo.saveMessage(matchRequestId, senderId, body);
  }

  /**
   * Check if a user can access a chat room.
   * Used by the gateway during connection/join validation.
   */
  async canAccess(matchRequestId: string, userId: string): Promise<boolean> {
    // Verify match request exists and is ACCEPTED
    const matchRequest = await this.matchmakingService.getById(matchRequestId);
    if (!matchRequest || matchRequest.status !== 'ACCEPTED') {
      return false;
    }

    // Check access
    return this.repo.canAccess(matchRequestId, userId);
  }

  /**
   * Get chat history without access validation.
   * Used by the gateway after access has already been verified in handleJoinRoom.
   *
   * @internal This method skips access checks - only use after explicit validation
   */
  async getHistoryWithoutValidation(matchRequestId: string): Promise<ChatMessageWithSender[]> {
    return this.repo.findMessages(matchRequestId);
  }
}

// Made with Bob