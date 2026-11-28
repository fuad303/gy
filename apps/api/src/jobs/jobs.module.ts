import { Module } from '@nestjs/common';
import { SlotReleaseJob } from './slot-release.job.js';
import { InPersonBookingExpiryJob } from './inperson-booking-expiry.job.js';
import { SubscriptionExpiryJob } from './subscription-expiry.job.js';
import { SlotsModule } from '../slots/slots.module.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';

/**
 * Jobs module.
 *
 * Handles all scheduled cron jobs for the platform.
 *
 * Dependencies:
 * - SlotsModule: for slot auto-release
 * - BookingsModule: for in-person booking expiry
 * - SubscriptionsModule: for subscription expiry
 *
 * Jobs:
 * - SlotReleaseJob: Runs every 5 minutes to release expired BOOKED slots
 * - InPersonBookingExpiryJob: Runs every 15 minutes to cancel expired IN_PERSON bookings
 * - SubscriptionExpiryJob: Runs every 5 minutes to expire subscriptions
 *
 * Note: ScheduleModule.forRoot() is registered in AppModule, not here.
 */
@Module({
  imports: [
    SlotsModule,
    BookingsModule,
    SubscriptionsModule,
  ],
  providers: [SlotReleaseJob, InPersonBookingExpiryJob, SubscriptionExpiryJob],
})
export class JobsModule {}

// Made with Bob