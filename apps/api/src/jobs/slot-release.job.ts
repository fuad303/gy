import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SlotsService } from '../slots/slots.service.js';

/**
 * Slot auto-release cron job.
 * 
 * Runs every 5 minutes to release expired BOOKED slots.
 * A slot is expired when its startUtc < NOW() (pure UTC comparison).
 * 
 * Architecture:
 * - Uses @nestjs/schedule for cron scheduling
 * - Delegates all logic to SlotsService.autoRelease()
 * - SlotsService emits 'slot.released' events for each released slot
 * - Job must not throw errors (catches and logs instead)
 */
@Injectable()
export class SlotReleaseJob {
  private readonly logger = new Logger(SlotReleaseJob.name);

  constructor(private readonly slotsService: SlotsService) {}

  /**
   * Runs every 5 minutes.
   * Releases all slots where startUtc < NOW() and status = BOOKED.
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleSlotRelease(): Promise<void> {
    try {
      this.logger.debug('Running slot auto-release job...');
      
      const count = await this.slotsService.autoRelease();
      
      if (count > 0) {
        this.logger.log(`Released ${count} expired slot(s)`);
      } else {
        this.logger.debug('No expired slots to release');
      }
    } catch (error: unknown) {
      // Log error but do not throw — job must not crash the process
      const message = error instanceof Error ? error.message : 'Unknown error';
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(
        `Slot auto-release job failed: ${message}`,
        stack,
      );
    }
  }
}

// Made with Bob