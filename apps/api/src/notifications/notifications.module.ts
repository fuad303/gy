import { Module } from '@nestjs/common';
import { DbModule } from '../db.module.js';
import { UsersModule } from '../users/users.module.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { SseService } from './sse.service.js';
import { NotificationsDb } from './repo/notifications.db.js';
import { NOTIFICATIONS_REPO } from './repo/notifications.repo.js';
import { FcmService } from './gateways/fcm.service.js';
import { FCM_GATEWAY } from './gateways/fcm.interface.js';
import { SmsService } from './gateways/sms.service.js';
import { SMS_GATEWAY } from './gateways/sms.interface.js';
import { BookingListener } from './listeners/booking.listener.js';
import { ClubListener } from './listeners/club.listener.js';
import { TeamListener } from './listeners/team.listener.js';
import { MatchListener } from './listeners/match.listener.js';
import { UserListener } from './listeners/user.listener.js';

/**
 * Notifications module.
 *
 * Provides:
 * - Multi-channel notification delivery (SSE, FCM, SMS)
 * - Notification history and management
 * - Event listeners for domain events
 */
@Module({
  imports: [DbModule, UsersModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    SseService,
    { provide: NOTIFICATIONS_REPO, useClass: NotificationsDb },
    { provide: FCM_GATEWAY, useClass: FcmService },
    { provide: SMS_GATEWAY, useClass: SmsService },
    // Event listeners
    BookingListener,
    ClubListener,
    TeamListener,
    MatchListener,
    UserListener,
  ],
  exports: [NotificationsService, SseService],
})
export class NotificationsModule {}

// Made with Bob