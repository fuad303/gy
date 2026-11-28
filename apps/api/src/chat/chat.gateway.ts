import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Inject, Logger, UsePipes, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import { AUTH_INSTANCE } from '../auth/auth.tokens.js';
import type { Auth } from '../auth/auth.config.js';
import { fromNodeHeaders } from 'better-auth/node';
import { ChatService } from './chat.service.js';
import { SendMessageDto } from './dto/send-message.dto.js';

/**
 * Authenticated Socket with user information.
 */
interface AuthenticatedSocket extends Socket {
  userId?: string;
  email?: string;
}

/**
 * ChatGateway — Socket.io WebSocket gateway for real-time team chat.
 *
 * Architecture:
 * - Session-based authentication via Better Auth (session cookies)
 * - Room-based messaging (one room per accepted match request)
 * - Access control enforced via ChatService
 * - Messages are persisted to database before broadcasting
 *
 * Events:
 * - 'join_room' — Client joins a match request chat room
 * - 'send_message' — Client sends a message to a room
 * - 'message' — Server broadcasts message to all clients in room
 * - 'error' — Server sends error to specific client
 */
@WebSocketGateway({
  namespace: '/chat',
  cors: {
    origin: [
      process.env.FRONTEND_URL ?? 'http://localhost:3001',
      process.env.ADMIN_URL ?? 'http://localhost:3002',
    ],
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly configService: ConfigService,
    @Inject(AUTH_INSTANCE) private readonly auth: Auth,
  ) {}

  /**
   * Handle new WebSocket connection.
   * Authenticates the client via Better Auth session cookie.
   */
  async handleConnection(client: AuthenticatedSocket) {
    try {
      // Validate session via Better Auth
      const session = await this.auth.api.getSession({
        headers: fromNodeHeaders(client.handshake.headers as any),
      });

      if (!session?.user) {
        this.logger.warn(`Connection rejected: No valid session`);
        client.emit('error', { message: 'Unauthorized' });
        client.disconnect();
        return;
      }

      // Store user info in socket data
      client.userId = session.user.id;
      client.email = session.user.email;
      client.data.userId = session.user.id;
      client.data.user = session.user;

      this.logger.log(`Client connected: ${client.id} (user: ${client.userId})`);
    } catch (error) {
      this.logger.warn(`Connection rejected: Session validation failed`);
      client.emit('error', { message: 'Unauthorized' });
      client.disconnect();
    }
  }

  /**
   * Handle client disconnect.
   */
  handleDisconnect(client: AuthenticatedSocket) {
    this.logger.log(`Client disconnected: ${client.id} (user: ${client.userId})`);
  }

  /**
   * Handle client joining a chat room.
   * 
   * Flow:
   * 1. Verify client is authenticated
   * 2. Verify user has access to the match request chat
   * 3. Join the Socket.io room (room name = matchRequestId)
   * 4. Send chat history to the client
   */
  @SubscribeMessage('join_room')
  async handleJoinRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { matchRequestId: string },
  ) {
    try {
      if (!client.userId) {
        client.emit('error', { message: 'Not authenticated' });
        return;
      }

      const { matchRequestId } = data;

      // Verify access
      const hasAccess = await this.chatService.canAccess(
        matchRequestId,
        client.userId,
      );

      if (!hasAccess) {
        client.emit('error', {
          message: 'You do not have access to this chat room',
        });
        return;
      }

      // Join the room
      await client.join(matchRequestId);
      this.logger.log(
        `User ${client.userId} joined room ${matchRequestId}`,
      );

      // Send chat history (access already verified above, skip double validation)
      const messages = await this.chatService.getHistoryWithoutValidation(
        matchRequestId,
      );

      client.emit('chat_history', { messages });
    } catch (error) {
      this.logger.error(`Error joining room:`, error);
      client.emit('error', {
        message: error instanceof Error ? error.message : 'Failed to join chat room',
      });
    }
  }

  /**
   * Handle client sending a message.
   * 
   * Flow:
   * 1. Verify client is authenticated
   * 2. Validate message DTO
   * 3. Save message via ChatService (includes access control)
   * 4. Broadcast message to all clients in the room
   */
  @SubscribeMessage('send_message')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async handleMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() dto: SendMessageDto,
  ) {
    try {
      if (!client.userId) {
        client.emit('error', { message: 'Not authenticated' });
        return;
      }

      // Save message (includes access control)
      const message = await this.chatService.saveMessage(
        dto.matchRequestId,
        client.userId,
        dto.body,
      );

      // Broadcast to all clients in the room (including sender)
      this.server.to(dto.matchRequestId).emit('message', message);

      this.logger.log(
        `Message sent in room ${dto.matchRequestId} by user ${client.userId}`,
      );
    } catch (error) {
      this.logger.error(`Error sending message:`, error);
      client.emit('error', {
        message: error instanceof Error ? error.message : 'Failed to send message',
      });
    }
  }
}

// Made with Bob