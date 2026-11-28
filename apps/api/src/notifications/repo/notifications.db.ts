import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { Notification, NotificationType } from '../../generated/prisma/client.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import { NotificationsRepo } from './notifications.repo.js';

/**
 * Notifications DB implementation.
 *
 * Architecture:
 * - Implements NotificationsRepo interface
 * - All Prisma calls wrapped in try/catch with handlePrismaError
 * - No business logic — pure data access only
 * - All methods use UTC timestamps
 */
@Injectable()
export class NotificationsDb implements NotificationsRepo {
  constructor(private readonly db: DbService) {}

  async create(data: {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    metadata?: Record<string, any>;
  }): Promise<Notification> {
    try {
      return await this.db.notification.create({
        data: {
          userId: data.userId,
          type: data.type,
          title: data.title,
          body: data.body,
          metadata: data.metadata || {},
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Notification' });
    }
  }

  async findByUserId(
    userId: string,
    options?: { limit?: number; offset?: number; unreadOnly?: boolean },
  ): Promise<Notification[]> {
    try {
      const where: Prisma.NotificationWhereInput = { userId };
      if (options?.unreadOnly) {
        where.isRead = false;
      }

      return await this.db.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: options?.limit,
        skip: options?.offset,
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Notification' });
    }
  }

  async countUnread(userId: string): Promise<number> {
    try {
      return await this.db.notification.count({
        where: { userId, isRead: false },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Notification' });
    }
  }

  async markAsRead(id: string, userId: string): Promise<Notification> {
    try {
      return await this.db.notification.update({
        where: { id, userId },
        data: { isRead: true },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Notification',
        onNotFound: 'Notification not found or does not belong to user',
      });
    }
  }

  async markAllAsRead(userId: string): Promise<number> {
    try {
      const result = await this.db.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
      });
      return result.count;
    } catch (error) {
      handlePrismaError(error, { entity: 'Notification' });
    }
  }

  async findById(id: string): Promise<Notification | null> {
    try {
      return await this.db.notification.findUnique({
        where: { id },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Notification' });
    }
  }
}

// Made with Bob