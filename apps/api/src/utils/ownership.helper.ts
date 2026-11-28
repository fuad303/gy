import { ForbiddenException } from '@nestjs/common';

// ─────────────────────────────────────────────────────────────────────────────
// OWNERSHIP GUARDS
//
// Use these instead of writing inline ownership checks in every service.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Throws ForbiddenException if ownerId does not match requestingUserId.
 * Use when a club owner tries to modify their own club/slots, or when
 * a team member tries to act on their own team.
 *
 * @example
 * assertOwnership(club.ownerId, req.user.id, 'Club');
 * assertOwnership(slot.club.ownerId, req.user.id, 'Slot');
 */
export function assertOwnership(
  ownerId: string,
  requestingUserId: string,
  entity: string,
): void {
  if (ownerId !== requestingUserId) {
    throw new ForbiddenException(
      `You do not have permission to perform this action on the ${entity}`,
    );
  }
}

/**
 * Throws ForbiddenException if the requestingUserId is not in the allowedIds array.
 * Use when multiple parties are permitted to act on the same resource.
 *
 * @example
 * // Either the player OR the club owner can cancel a booking
 * assertOneOf([booking.playerId, slot.club.ownerId], req.user.id, 'booking cancellation');
 *
 * // Any admin can also act — include req.user.role check before calling if needed
 */
export function assertOneOf(
  allowedIds: string[],
  requestingUserId: string,
  action: string,
): void {
  if (!allowedIds.includes(requestingUserId)) {
    throw new ForbiddenException(
      `You do not have permission to perform ${action}`,
    );
  }
}
