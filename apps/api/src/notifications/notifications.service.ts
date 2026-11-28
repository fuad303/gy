import { Inject, Injectable, Logger } from '@nestjs/common';
import type { NotificationType } from '../generated/prisma/client.js';
import type { NotificationsRepo } from './repo/notifications.repo.js';
import { NOTIFICATIONS_REPO } from './repo/notifications.repo.js';
import type { IFcmGateway } from './gateways/fcm.interface.js';
import { FCM_GATEWAY } from './gateways/fcm.interface.js';
import type { ISmsGateway } from './gateways/sms.interface.js';
import { SMS_GATEWAY } from './gateways/sms.interface.js';
import { SseService } from './sse.service.js';
import type { UsersRepo } from '../users/repo/users.repo.js';
import { USERS_REPO } from '../users/repo/users.repo.js';

/**
 * Notifications service.
 *
 * Architecture:
 * - Orchestrates multi-channel notification delivery (SSE, FCM, SMS)
 * - Subscribes to domain events via event listeners
 * - Failures in one channel do NOT block other channels
 * - All notifications are persisted to database for history
 * - Service layer only — no direct Prisma calls
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(NOTIFICATIONS_REPO)
    private readonly repo: NotificationsRepo,
    @Inject(USERS_REPO)
    private readonly usersRepo: UsersRepo,
    @Inject(FCM_GATEWAY)
    private readonly fcm: IFcmGateway,
    @Inject(SMS_GATEWAY)
    private readonly sms: ISmsGateway,
    private readonly sse: SseService,
  ) {}

  /**
   * Send a notification to a user via all available channels.
   * Persists to database and fans out to SSE, FCM, and optionally SMS.
   *
   * @param userId - Target user ID
   * @param type - Notification type enum
   * @param title - Notification title
   * @param body - Notification body
   * @param metadata - Optional metadata object
   * @param sendSms - Whether to send SMS (default: false, only for critical events)
   */
  async send(
    userId: string,
    type: NotificationType,
    title: string,
    body: string,
    metadata?: Record<string, any>,
    sendSms = false,
  ): Promise<void> {
    try {
      // 1. Persist to database
      const notification = await this.repo.create({
        userId,
        type,
        title,
        body,
        metadata,
      });

      this.logger.log(`Notification created: ${notification.id} for user ${userId}`);

      // 2. Fan out to all channels (failures in one channel don't block others)
      await Promise.allSettled([
        this.sendViaSSE(userId, notification),
        this.sendViaFCM(userId, title, body),
        sendSms ? this.sendViaSMS(userId, body) : Promise.resolve(),
      ]);
    } catch (error) {
      this.logger.error(`Failed to send notification to user ${userId}:`, error);
      // Don't throw — notification failures should not block domain operations
    }
  }

  /**
   * Send notification via SSE to all active connections.
   */
  private async sendViaSSE(userId: string, notification: any): Promise<void> {
    try {
      const sent = this.sse.sendToUser(userId, {
        type: 'notification',
        data: notification,
      });

      if (sent) {
        this.logger.log(`SSE notification delivered to user ${userId}`);
      } else {
        this.logger.debug(`No active SSE connections for user ${userId}`);
      }
    } catch (error) {
      this.logger.error(`SSE delivery failed for user ${userId}:`, error);
    }
  }

  /**
   * Send notification via FCM push.
   */
  private async sendViaFCM(userId: string, title: string, body: string): Promise<void> {
    try {
      const user = await this.usersRepo.findById(userId);
      if (!user?.fcmToken) {
        this.logger.debug(`No FCM token for user ${userId}`);
        return;
      }

      const sent = await this.fcm.sendToDevice(user.fcmToken, { title, body });
      if (sent) {
        this.logger.log(`FCM notification delivered to user ${userId}`);
      } else {
        this.logger.warn(`FCM delivery failed for user ${userId}`);
      }
    } catch (error) {
      this.logger.error(`FCM delivery error for user ${userId}:`, error);
    }
  }

  /**
   * Send notification via SMS.
   * Only used for critical events (club approval, match acceptance, etc.)
   */
  private async sendViaSMS(userId: string, message: string): Promise<void> {
    try {
      const user = await this.usersRepo.findById(userId);
      if (!user) {
        this.logger.warn(`User ${userId} not found for SMS delivery`);
        return;
      }

      // TODO: Add phone number field to User model
      // For now, skip SMS if no phone number
      this.logger.debug(`SMS delivery skipped for user ${userId} (phone number not implemented)`);
    } catch (error) {
      this.logger.error(`SMS delivery error for user ${userId}:`, error);
    }
  }

  /**
   * Get notification history for a user.
   */
  async getHistory(
    userId: string,
    options?: { limit?: number; offset?: number; unreadOnly?: boolean },
  ) {
    return this.repo.findByUserId(userId, options);
  }

  /**
   * Get unread notification count for a user.
   */
  async getUnreadCount(userId: string): Promise<number> {
    return this.repo.countUnread(userId);
  }

  /**
   * Mark a notification as read.
   */
  async markAsRead(notificationId: string, userId: string) {
    return this.repo.markAsRead(notificationId, userId);
  }

  /**
   * Mark all notifications as read for a user.
   */
  async markAllAsRead(userId: string): Promise<number> {
    return this.repo.markAllAsRead(userId);
  }
}

// Made with Bob