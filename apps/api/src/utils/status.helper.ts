import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type {
  ClubStatus,
  TeamStatus,
  UserStatus,
  SlotStatus,
  PaymentStatus,
} from '../generated/prisma/client.js';

// ─────────────────────────────────────────────────────────────────────────────
// STATUS GUARDS
//
// Use these instead of writing inline status checks in every service.
// All throw NestJS HTTP exceptions so they propagate correctly through
// the global exception filter.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Throws NotFoundException with a standard message if the value is null/undefined.
 * Use after any DB findUnique/findFirst that may return null.
 *
 * @example
 * const club = await repo.findById(id);
 * assertFound(club, 'Club', id);
 */
export function assertFound<T>(
  value: T | null | undefined,
  entity: string,
  id?: string,
): asserts value is T {
  if (value === null || value === undefined) {
    const detail = id ? ` with id "${id}"` : '';
    throw new NotFoundException(`${entity}${detail} not found`);
  }
}

/**
 * Throws ForbiddenException if the club status is not APPROVED.
 * Use before any player-facing operation that requires an active, bookable club
 * (e.g. viewing slots, initiating a booking).
 */
export function assertClubApproved(club: { status: ClubStatus; name: string }): void {
  if (club.status !== 'APPROVED') {
    throw new ForbiddenException(
      `Club "${club.name}" is not available (status: ${club.status})`,
    );
  }
}

/**
 * Throws ForbiddenException if the club status is BLOCKED.
 * Use for club-owner operations that should still work on PENDING/REJECTED clubs
 * but not on BLOCKED ones.
 */
export function assertClubNotBlocked(club: { status: ClubStatus; name: string }): void {
  if (club.status === 'BLOCKED') {
    throw new ForbiddenException(`Club "${club.name}" has been blocked`);
  }
}

/**
 * Throws ForbiddenException if the user account is BLOCKED.
 * Use at the start of any operation a player or club owner initiates.
 */
export function assertUserActive(user: { status: UserStatus; name: string }): void {
  if (user.status === 'BLOCKED') {
    throw new ForbiddenException(`Account "${user.name}" has been blocked`);
  }
}

/**
 * Throws ForbiddenException if the team status is BLOCKED.
 * Use before any matchmaking, invite, or booking operation involving a team.
 */
export function assertTeamActive(team: { status: TeamStatus; name: string }): void {
  if (team.status === 'BLOCKED') {
    throw new ForbiddenException(`Team "${team.name}" has been blocked`);
  }
}

/**
 * Throws BadRequestException if the slot is not AVAILABLE.
 * Use at the top of any booking creation flow to ensure the slot can be booked.
 *
 * @example
 * const slot = await slotsRepo.findById(slotId);
 * assertSlotAvailable(slot);
 */
export function assertSlotAvailable(slot: { status: SlotStatus; id: string }): void {
  if (slot.status !== 'AVAILABLE') {
    throw new BadRequestException(
      `Slot ${slot.id} is not available (current status: ${slot.status})`,
    );
  }
}

/**
 * Throws BadRequestException if the booking payment status is not PENDING.
 * Use before confirming an in-person payment or running the approval flow.
 *
 * @example
 * const booking = await bookingsRepo.findById(bookingId);
 * assertBookingPending(booking);
 */
export function assertBookingPending(booking: {
  paymentStatus: PaymentStatus;
  id: string;
}): void {
  if (booking.paymentStatus !== 'PENDING') {
    throw new BadRequestException(
      `Booking ${booking.id} cannot be acted on (status: ${booking.paymentStatus})`,
    );
  }
}
