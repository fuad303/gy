import { Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway.js';
import { ChatService } from './chat.service.js';
import { ChatController } from './chat.controller.js';
import { ChatDb } from './repo/chat.db.js';
import { CHAT_REPO } from './repo/chat.repo.js';
import { DbModule } from '../db.module.js';
import { MatchmakingModule } from '../matchmaking/matchmaking.module.js';

/**
 * ChatModule — Real-time team chat functionality.
 * 
 * Provides:
 * - Socket.io WebSocket gateway for real-time messaging
 * - Message persistence and history retrieval
 * - Access control (only matched team members can chat)
 * - JWT authentication on WebSocket handshake
 * 
 * Architecture:
 * - Gateway handles WebSocket connections and events
 * - Service handles business logic and access control
 * - Repository handles database operations
 * - Depends on MatchmakingModule for match request validation
 */
@Module({
  imports: [DbModule, MatchmakingModule],
  controllers: [ChatController],
  providers: [
    ChatGateway,
    ChatService,
    {
      provide: CHAT_REPO,
      useClass: ChatDb,
    },
  ],
  exports: [ChatService],
})
export class ChatModule {}

// Made with Bob