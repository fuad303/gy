import type { ChatMessage, User } from '../../generated/prisma/client.js';

/**
 * ChatMessage with sender information included.
 */
export type ChatMessageWithSender = ChatMessage & {
  sender: Pick<User, 'id' | 'email' | 'name' | 'image'>;
};

/**
 * ChatRepo — Repository interface for ChatMessage operations.
 *
 * Handles chat message persistence and access control queries.
 * All methods return promises and throw on errors (handled by DB implementation).
 */
export interface ChatRepo {
  /**
   * Save a new chat message to a match request conversation.
   * Returns the message with sender information included.
   */
  saveMessage(
    matchRequestId: string,
    senderId: string,
    body: string,
  ): Promise<ChatMessageWithSender>;

  /**
   * Find all messages for a match request, ordered by sentAt ascending.
   * Limit to last 100 messages for performance.
   * Returns messages with sender information included.
   */
  findMessages(matchRequestId: string): Promise<ChatMessageWithSender[]>;

  /**
   * Check if a user can access a match request's chat.
   * Returns true if user is a member of either the requesting or target team.
   */
  canAccess(matchRequestId: string, userId: string): Promise<boolean>;
}

export const CHAT_REPO = Symbol('CHAT_REPO');

// Made with Bob