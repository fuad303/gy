import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from '../notifications.service.js';

/**
 * User event listener.
 *
 * Listens to user-related domain events and triggers notifications.
 * Events handled:
 * - user.blocked
 * - user.unblocked
 */
@Injectable()
export class UserListener {
  private readonly logger = new Logger(UserListener.name);

  constructor(private readonly notifications: NotificationsService) {}

  @OnEvent('user.blocked')
  async handleUserBlocked(payload: {
    userId: string;
    userName: string;
  }) {
    this.logger.log(`Handling user.blocked event: ${payload.userId}`);

    await this.notifications.send(
      payload.userId,
      'USER_BLOCKED',
      'Account Blocked',
      `Your account has been blocked by the platform administrator. Please contact support for more information.`,
      {},
      true, // Send SMS for critical event
    );
  }

  @OnEvent('user.unblocked')
  async handleUserUnblocked(payload: {
    userId: string;
    userName: string;
  }) {
    this.logger.log(`Handling user.unblocked event: ${payload.userId}`);

    await this.notifications.send(
      payload.userId,
      'USER_UNBLOCKED',
      'Account Unblocked',
      `Your account has been unblocked. You can now access the platform again.`,
      {},
    );
  }
}

// Made with Bob