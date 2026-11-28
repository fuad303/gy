import { Controller, Get, Param, Patch, Query, Sse, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { Observable } from 'rxjs';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { NotificationsService } from './notifications.service.js';
import { SseService } from './sse.service.js';

/**
 * Notifications controller.
 *
 * Endpoints:
 * - GET /notifications/stream - SSE endpoint for real-time notifications
 * - GET /notifications - Get notification history
 * - GET /notifications/unread-count - Get unread count
 * - PATCH /notifications/:id/read - Mark notification as read
 * - PATCH /notifications/read-all - Mark all as read
 */
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly service: NotificationsService,
    private readonly sse: SseService,
  ) {}

  /**
   * SSE endpoint for real-time notifications.
   * Keeps connection alive and streams notifications as they arrive.
   */
  @Get('stream')
  stream(@CurrentUser('id') userId: string, @Query('res') res: Response): Observable<any> {
    this.sse.addConnection(userId, res);
    // Return empty observable — SSE service handles the connection
    return new Observable((subscriber) => {
      res.on('close', () => {
        subscriber.complete();
      });
    });
  }

  /**
   * Get notification history for the current user.
   * Supports pagination and filtering by unread status.
   */
  @Get()
  async getHistory(
    @CurrentUser('id') userId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('unreadOnly') unreadOnly?: string,
  ) {
    return this.service.getHistory(userId, {
      limit: limit ? parseInt(limit, 10) : 50,
      offset: offset ? parseInt(offset, 10) : 0,
      unreadOnly: unreadOnly === 'true',
    });
  }

  /**
   * Get unread notification count for the current user.
   */
  @Get('unread-count')
  async getUnreadCount(@CurrentUser('id') userId: string) {
    const count = await this.service.getUnreadCount(userId);
    return { count };
  }

  /**
   * Mark a specific notification as read.
   */
  @Patch(':id/read')
  async markAsRead(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.service.markAsRead(id, userId);
  }

  /**
   * Mark all notifications as read for the current user.
   */
  @Patch('read-all')
  async markAllAsRead(@CurrentUser('id') userId: string) {
    const count = await this.service.markAllAsRead(userId);
    return { markedCount: count };
  }
}

// Made with Bob