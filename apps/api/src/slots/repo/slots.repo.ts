import type { Slot, SlotStatus } from '../../generated/prisma/client.js';
import type { CreateSlotDto } from '../dto/create-slot.dto.js';

export const SLOTS_REPO = 'SLOTS_REPO';

/**
 * Slots repository interface.
 * All slot data access goes through this contract.
 * Implementation: slots.db.ts (Prisma)
 *
 * NOTE: Slots are stored with startUtc / endUtc (full UTC timestamps).
 * The date+hour to UTC conversion happens in SlotsService before reaching here.
 */
export interface ISlotsRepo {
  /**
   * Creates a new slot for a club.
   * Receives pre-computed startUtc and endUtc from the service layer.
   * The slot is created with AVAILABLE status.
   * Throws ConflictException if (clubId, startUtc) already exists.
   */
  create(
    clubId: string,
    startUtc: Date,
    endUtc: Date,
    priceAfn: string,
    depositPercent?: number,
  ): Promise<Slot>;

  /**
   * Finds all slots for a specific club within a UTC time window.
   * Used by the calendar view — caller converts local date range to UTC.
   */
  findByClubAndDateRange(clubId: string, from: Date, to: Date): Promise<Slot[]>;

  /**
   * Finds a single slot by ID with club relation.
   * Returns null if not found.
   * Includes full club revenue config fields needed by FeeCalculatorService.
   */
  findById(id: string): Promise<(Slot & {
    club: {
      id: string;
      ownerId: string;
      status: string;
      name: string;
      cutType: string;
      cutValue: import('../../generated/prisma/client.js').Prisma.Decimal;
      cutActive: boolean;
      bookingApprovalMode: string;
    };
  }) | null>;

  /**
   * Updates the status of a slot.
   * Used for: AVAILABLE → LOCKED → BOOKED transitions,
   * and for deactivation (→ INACTIVE) and auto-release (BOOKED → AVAILABLE).
   */
  setStatus(id: string, status: SlotStatus): Promise<Slot>;

  /**
   * Finds all BOOKED slots whose startUtc is in the past.
   * Used by the auto-release cron job.
   * Query: WHERE status = 'BOOKED' AND startUtc < NOW()
   * Includes club relation for notification purposes.
   */
  findExpiredBooked(): Promise<(Slot & { club: { ownerId: string; name: string } })[]>;

  /**
   * Finds multiple slots by their IDs.
   * Used when bulk-fetching slots for bookings or validation.
   */
  findByIds(ids: string[]): Promise<Slot[]>;
}

// Made with Bob
