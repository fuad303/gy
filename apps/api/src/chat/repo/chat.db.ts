import { Injectable } from '@nestjs/common';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import type { ChatRepo, ChatMessageWithSender } from './chat.repo.js';

/**
 * ChatDb — Prisma implementation of ChatRepo.
 * 
 * All methods wrap Prisma calls with handlePrismaError.
 * No business logic — only database operations.
 */
@Injectable()
export class ChatDb implements ChatRepo {
  private readonly MESSAGE_LIMIT = 100;

  constructor(private readonly db: DbService) {}

  async saveMessage(
    matchRequestId: string,
    senderId: string,
    body: string,
  ): Promise<ChatMessageWithSender> {
    try {
      return await this.db.chatMessage.create({
        data: {
          matchRequestId,
          senderId,
          body,
        },
        include: {
          sender: {
            select: {
              id: true,
              email: true,
              name: true,
              image: true,
            },
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ChatMessage' });
    }
  }

  async findMessages(matchRequestId: string): Promise<ChatMessageWithSender[]> {
    try {
      // Get last 100 messages (most recent first), then reverse to show oldest first
      const messages = await this.db.chatMessage.findMany({
        where: { matchRequestId },
        include: {
          sender: {
            select: {
              id: true,
              email: true,
              name: true,
              image: true,
            },
          },
        },
        orderBy: { sentAt: 'desc' },
        take: this.MESSAGE_LIMIT,
      });

      // Reverse to show oldest message first (chronological order)
      return messages.reverse();
    } catch (error) {
      handlePrismaError(error, { entity: 'ChatMessage' });
    }
  }

  async canAccess(matchRequestId: string, userId: string): Promise<boolean> {
    try {
      // Optimized: Use COUNT query instead of full join
      // Check if user is an ACCEPTED member of either team in the match request
      const count = await this.db.teamMember.count({
        where: {
          userId,
          status: 'ACCEPTED',
          team: {
            OR: [
              { outgoingMatchRequests: { some: { id: matchRequestId } } },
              { incomingMatchRequests: { some: { id: matchRequestId } } },
            ],
          },
        },
      });

      return count > 0;
    } catch (error) {
      handlePrismaError(error, { entity: 'MatchRequest' });
    }
  }
}

// Made with Bob