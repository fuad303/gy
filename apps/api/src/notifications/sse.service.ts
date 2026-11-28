import { Injectable, Logger } from '@nestjs/common';
import { Response } from 'express';

/**
 * SSE (Server-Sent Events) service for real-time in-app notifications.
 *
 * Architecture:
 * - Maintains active SSE connections per user
 * - Delivers notifications within 5 seconds of domain events
 * - Automatically cleans up closed connections
 * - Thread-safe connection management
 */
@Injectable()
export class SseService {
  private readonly logger = new Logger(SseService.name);
  private readonly connections = new Map<string, Set<Response>>();

  /**
   * Register a new SSE connection for a user.
   * Sets up SSE headers and keeps connection alive.
   */
  addConnection(userId: string, res: Response): void {
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

    // Send initial connection event
    res.write('data: {"type":"connected"}\n\n');

    // Add to connections map
    if (!this.connections.has(userId)) {
      this.connections.set(userId, new Set());
    }
    this.connections.get(userId)!.add(res);

    this.logger.log(`SSE connection established for user ${userId}`);

    // Clean up on connection close
    res.on('close', () => {
      this.removeConnection(userId, res);
    });

    // Keep-alive ping every 30 seconds
    const keepAliveInterval = setInterval(() => {
      if (res.writableEnded) {
        clearInterval(keepAliveInterval);
        return;
      }
      res.write(': keep-alive\n\n');
    }, 30000);

    res.on('close', () => {
      clearInterval(keepAliveInterval);
    });
  }

  /**
   * Remove a specific SSE connection for a user.
   */
  private removeConnection(userId: string, res: Response): void {
    const userConnections = this.connections.get(userId);
    if (userConnections) {
      userConnections.delete(res);
      if (userConnections.size === 0) {
        this.connections.delete(userId);
      }
    }
    this.logger.log(`SSE connection closed for user ${userId}`);
  }

  /**
   * Send a notification to all active SSE connections for a user.
   * Returns true if at least one connection received the notification.
   */
  sendToUser(userId: string, notification: { type: string; data: any }): boolean {
    const userConnections = this.connections.get(userId);
    if (!userConnections || userConnections.size === 0) {
      this.logger.debug(`No active SSE connections for user ${userId}`);
      return false;
    }

    const message = `data: ${JSON.stringify(notification)}\n\n`;
    let sentCount = 0;

    for (const res of Array.from(userConnections)) {
      try {
        if (!res.writableEnded) {
          res.write(message);
          sentCount++;
        }
      } catch (error) {
        this.logger.error(`Failed to send SSE to user ${userId}:`, error);
        this.removeConnection(userId, res);
      }
    }

    this.logger.log(`SSE notification sent to ${sentCount} connection(s) for user ${userId}`);
    return sentCount > 0;
  }

  /**
   * Get count of active SSE connections for a user.
   */
  getConnectionCount(userId: string): number {
    return this.connections.get(userId)?.size || 0;
  }

  /**
   * Get total count of active SSE connections across all users.
   */
  getTotalConnectionCount(): number {
    let total = 0;
    for (const connections of Array.from(this.connections.values())) {
      total += connections.size;
    }
    return total;
  }

  /**
   * Close all SSE connections for a user.
   * Used when a user is blocked or logged out.
   */
  closeAllForUser(userId: string): void {
    const userConnections = this.connections.get(userId);
    if (userConnections) {
      for (const res of Array.from(userConnections)) {
        try {
          res.end();
        } catch (error) {
          this.logger.error(`Failed to close SSE connection for user ${userId}:`, error);
        }
      }
      this.connections.delete(userId);
      this.logger.log(`All SSE connections closed for user ${userId}`);
    }
  }
}

// Made with Bob