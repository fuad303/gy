import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { BookingsService } from '../bookings/bookings.service.js';

/**
 * In-person booking expiry cron job.
 *
 * Runs every 15 minutes to auto-cancel expired IN_PERSON bookings.
 * A booking is expired when:
 * - paymentMethod = IN_PERSON
 * - paymentStatus = PENDING
 * - createdAt < NOW() - 24 hours
 *
 * Architecture:
 * - Uses @nestjs/schedule for cron scheduling
 * - Queries via BookingsService (follows Rule 3 - no direct repo access)
 * - Delegates cancellation to BookingsService.cancelBooking()
 * - Uses 'system' as the actor for audit trail
 * - Job must not throw errors (catches and logs instead)
 */
@Injectable()
export class InPersonBookingExpiryJob {
  private readonly logger = new Logger(InPersonBookingExpiryJob.name);

  constructor(
    private readonly bookingsService: BookingsService,
  ) {}

  /**
   * Runs every 15 minutes.
   * Auto-cancels IN_PERSON bookings that have been PENDING for >24 hours.
   */
  @Cron('*/15 * * * *') // Every 15 minutes
  async handleInPersonExpiry(): Promise<void> {
    try {
      this.logger.debug('Running in-person booking expiry job...');

      // Calculate 24 hours ago using UTC milliseconds (Rule 11)
      const expiredBefore = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      // Find expired in-person bookings (>24 hours old, still PENDING)
      const expiredBookings = await this.bookingsService.getExpiredInPersonBookings(expiredBefore);

      if (expiredBookings.length === 0) {
        this.logger.debug('No expired in-person bookings to cancel');
        return;
      }

      this.logger.log(
        `Found ${expiredBookings.length} expired in-person booking(s)`,
      );

      // Cancel each expired booking
      let successCount = 0;
      let failCount = 0;

      for (const booking of expiredBookings) {
        try {
          // Use 'system' as the actor for system-initiated cancellations
          await this.bookingsService.cancelBooking(
            booking.id,
            'system',
            'ADMIN', // System acts as admin
          );
          successCount++;
        } catch (error: unknown) {
          failCount++;
          const message = error instanceof Error ? error.message : 'Unknown error';
          this.logger.error(
            `Failed to cancel booking ${booking.id}: ${message}`,
          );
        }
      }

      this.logger.log(
        `Cancelled ${successCount} expired in-person booking(s)${failCount > 0 ? `, ${failCount} failed` : ''}`,
      );
    } catch (error: unknown) {
      // Log error but do not throw — job must not crash the process
      const message = error instanceof Error ? error.message : 'Unknown error';
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `In-person booking expiry job failed: ${message}`,
        stack,
      );
    }
  }
}

// Made with Bob