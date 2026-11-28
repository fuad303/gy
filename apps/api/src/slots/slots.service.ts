import {
  Injectable,
  Inject,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import type { Slot } from '../generated/prisma/client.js';
import type { ISlotsRepo } from './repo/slots.repo.js';
import { SLOTS_REPO } from './repo/slots.repo.js';
import { ClubsService } from '../clubs/clubs.service.js';
import { CreateSlotDto } from './dto/create-slot.dto.js';
import { localSlotToUtc, isSlotInPast, slotUtcToLabel, toPostgresDate } from '../utils/slot.helper.js';
import { assertFound } from '../utils/status.helper.js';
import { assertOwnership } from '../utils/ownership.helper.js';

/**
 * Slots service.
 * Handles slot activation, deactivation, Redis locking, and auto-release.
 *
 * TIME MODEL:
 *   - Client submits date (YYYY-MM-DD) + startHour (0–23) in platform-local time.
 *   - This service converts to UTC using localSlotToUtc() (date-fns-tz).
 *   - DB stores startUtc / endUtc as full UTC DateTime values.
 *   - All comparisons downstream are pure UTC — no offset arithmetic needed.
 *
 * REDIS:
 *   - Redis is the authoritative lock mechanism (Rule 10).
 *   - DB status (LOCKED/AVAILABLE) is kept in sync but Redis is source of truth.
 */
@Injectable()
export class SlotsService {
  private readonly timezone: string;

  constructor(
    @Inject(SLOTS_REPO) private readonly slotsRepo: ISlotsRepo,
    private readonly clubsService: ClubsService,
    @Inject('REDIS') private readonly redis: Redis,
    private readonly eventEmitter: EventEmitter2,
    private readonly configService: ConfigService,
  ) {
    // Read platform timezone once at startup — never hardcode the offset.
    // PLATFORM_TIMEZONE must be an IANA timezone name e.g. 'Asia/Kabul'.
    this.timezone = this.configService.getOrThrow<string>('PLATFORM_TIMEZONE');
  }

  /**
   * Activates a new slot for a club.
   * Only the club owner can activate slots for their club.
   * Converts the submitted local date+hour to UTC before storing.
   */
  async activateSlot(
    clubId: string,
    ownerId: string,
    dto: CreateSlotDto,
  ): Promise<Slot> {
    // Verify club ownership
    const club = await this.clubsService.getById(clubId);
    assertOwnership(club.ownerId, ownerId, 'Club');

    // Convert platform-local date+hour to UTC — single conversion point
    const startUtc = localSlotToUtc(dto.date, dto.startHour, this.timezone);
    const endUtc = new Date(startUtc.getTime() + 60 * 60 * 1000); // +1 hour

    // Validate slot is in the future (compare UTC against UTC)
    if (isSlotInPast(startUtc)) {
      throw new BadRequestException('Cannot activate a slot in the past');
    }

    const slot = await this.slotsRepo.create(clubId, startUtc, endUtc, dto.priceAfn, dto.depositPercent ?? 0);

    this.eventEmitter.emit('slot.activated', {
      slotId: slot.id,
      clubId: slot.clubId,
      startUtc: slot.startUtc,
    });

    return slot;
  }

  /**
   * Deactivates a slot (sets status to INACTIVE).
   * Only the club owner can deactivate their slots.
   * Cannot deactivate BOOKED or LOCKED slots.
   */
  async deactivateSlot(slotId: string, ownerId: string): Promise<Slot> {
    const slot = await this.slotsRepo.findById(slotId);
    assertFound(slot, 'Slot', slotId);

    assertOwnership(slot.club.ownerId, ownerId, 'Slot');

    if (slot.status === 'BOOKED') {
      throw new BadRequestException(
        'Cannot deactivate a booked slot. Cancel the booking first.',
      );
    }

    if (slot.status === 'LOCKED') {
      throw new BadRequestException(
        'Cannot deactivate a locked slot. Wait for the booking process to complete.',
      );
    }

    const updatedSlot = await this.slotsRepo.setStatus(slotId, 'INACTIVE');

    this.eventEmitter.emit('slot.deactivated', {
      slotId: updatedSlot.id,
      clubId: updatedSlot.clubId,
    });

    return updatedSlot;
  }

  /**
   * Gets all slots for a club within a date range.
   * Converts local date strings to UTC boundaries using platform timezone.
   *
   * @param clubId - The club ID
   * @param fromDate - Start date in YYYY-MM-DD format (local date)
   * @param toDate - End date in YYYY-MM-DD format (local date)
   */
  async getSlotsByDateRange(
    clubId: string,
    fromDate: string,
    toDate: string,
  ): Promise<Slot[]> {
    // Convert local date boundaries to UTC
    // Start of fromDate (00:00 local time)
    const from = localSlotToUtc(fromDate, 0, this.timezone);
    
    // End of toDate: midnight of next local day minus 1ms = 23:59:59.999 local
    const toMidnight = localSlotToUtc(toDate, 0, this.timezone);
    const to = new Date(toMidnight.getTime() + 24 * 60 * 60 * 1000 - 1);
    
    return this.slotsRepo.findByClubAndDateRange(clubId, from, to);
  }

  /**
   * Gets all slots for a club on a specific local date.
   * Converts the local date to a UTC window covering the full local day.
   */
  async getSlotsByDate(clubId: string, localDate: string): Promise<Slot[]> {
    // Build UTC window: start of local day → end of local day
    const from = localSlotToUtc(localDate, 0, this.timezone);
    
    // End of day: midnight of next local day minus 1ms = 23:59:59.999 local
    const to = new Date(from.getTime() + 24 * 60 * 60 * 1000 - 1);
    
    return this.slotsRepo.findByClubAndDateRange(clubId, from, to);
  }

  /**
   * Locks a slot for booking (5-minute TTL).
   *
   * CRITICAL: Redis locking mechanism (Rule 10).
   * 1. Verify slot status is AVAILABLE
   * 2. Acquire Redis lock with SETNX (5-min TTL)
   * 3. If lock fails → throw ConflictException (do NOT update DB)
   * 4. Update DB status to LOCKED
   */
  async lockSlot(slotId: string): Promise<Slot> {
    const slot = await this.slotsRepo.findById(slotId);
    assertFound(slot, 'Slot', slotId);

    if (slot.status !== 'AVAILABLE') {
      throw new ConflictException(
        `Slot is not available (current status: ${slot.status})`,
      );
    }

    const lockKey = `slot:lock:${slotId}`;
    const lockAcquired = await this.redis.set(lockKey, '1', 'EX', 300, 'NX');

    if (!lockAcquired) {
      throw new ConflictException(
        'Slot is currently locked by another user. Please try again in a few minutes.',
      );
    }

    const lockedSlot = await this.slotsRepo.setStatus(slotId, 'LOCKED');

    this.eventEmitter.emit('slot.locked', {
      slotId: lockedSlot.id,
      clubId: lockedSlot.clubId,
    });

    return lockedSlot;
  }

  /**
   * Releases a slot lock (on payment failure or timeout).
   */
  async releaseSlotLock(slotId: string): Promise<Slot> {
    const lockKey = `slot:lock:${slotId}`;
    await this.redis.del(lockKey);

    const slot = await this.slotsRepo.setStatus(slotId, 'AVAILABLE');

    this.eventEmitter.emit('slot.lock.released', {
      slotId: slot.id,
      clubId: slot.clubId,
    });

    return slot;
  }

  /**
   * Marks a slot as BOOKED (on successful payment).
   */
  async markBooked(slotId: string): Promise<Slot> {
    const lockKey = `slot:lock:${slotId}`;
    await this.redis.del(lockKey);

    const slot = await this.slotsRepo.setStatus(slotId, 'BOOKED');

    this.eventEmitter.emit('slot.booked', {
      slotId: slot.id,
      clubId: slot.clubId,
    });

    return slot;
  }

  /**
   * Auto-release expired BOOKED slots.
   * Called by the BullMQ cron job every 5 minutes.
   *
   * A slot is expired when startUtc < NOW() (pure UTC comparison — no arithmetic).
   */
  async autoRelease(): Promise<number> {
    const expiredSlots = await this.slotsRepo.findExpiredBooked();

    for (const slot of expiredSlots) {
      await this.slotsRepo.setStatus(slot.id, 'AVAILABLE');

      this.eventEmitter.emit('slot.released', {
        slotId: slot.id,
        clubId: slot.clubId,
        clubOwnerId: slot.club.ownerId,
        clubName: slot.club.name,
        slotDate: toPostgresDate(slot.startUtc),
        slotTime: slotUtcToLabel(slot.startUtc, this.timezone),
      });
    }

    return expiredSlots.length;
  }

  /**
   * Gets a single slot by ID with club relation.
   * Used by bookings service to verify slot details and club status.
   * Includes full club revenue config for fee calculation.
   */
  async getById(id: string) {
    const slot = await this.slotsRepo.findById(id);
    assertFound(slot, 'Slot', id);
    return slot;
  }
}

// Made with Bob
