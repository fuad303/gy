import type { Notification, NotificationType } from '../../generated/prisma/client.js';

export const NOTIFICATIONS_REPO = 'NOTIFICATIONS_REPO';

export interface NotificationsRepo {
  create(data: {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    metadata?: Record<string, any>;
  }): Promise<Notification>;

  findByUserId(
    userId: string,
    options?: { limit?: number; offset?: number; unreadOnly?: boolean },
  ): Promise<Notification[]>;

  countUnread(userId: string): Promise<number>;

  markAsRead(id: string, userId: string): Promise<Notification>;

  markAllAsRead(userId: string): Promise<number>;

  findById(id: string): Promise<Notification | null>;
}

// Made with Bob
