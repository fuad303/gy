// ─────────────────────────────────────────────────────────────────────────────
// SLOT DATE/TIME HELPERS
//
// Slot time conversion is needed in:
//   - SlotsService    (convert client-local date+hour → UTC for storage)
//   - BookingsService (validate slot is bookable)
//   - JobsService     (auto-release: find expired slots via startUtc < NOW())
//   - NotificationsService (render slot time in notification body)
//
// Architecture:
//   - Clients submit: date (YYYY-MM-DD) + startHour (0–23) in PLATFORM_TIMEZONE
//   - Server converts to UTC using date-fns-tz and stores startUtc / endUtc
//   - All server-side comparisons use UTC DateTime — zero timezone arithmetic
//   - Frontend converts startUtc → local display time using the platform timezone
//
// CRITICAL: Never use new Date().getHours() or new Date(year, month, day) on
// the server. Always use UTC methods or date-fns-tz. See AGENTS.md Rule 11.
// ─────────────────────────────────────────────────────────────────────────────

import { fromZonedTime, toZonedTime, format } from 'date-fns-tz';

/**
 * Converts a platform-local date string + hour integer to a UTC Date.
 * This is the single authoritative conversion point — called once at slot creation.
 *
 * @param date     - Date string in YYYY-MM-DD format (platform local date)
 * @param hour     - Start hour 0–23 (platform local hour)
 * @param timezone - IANA timezone string from PLATFORM_TIMEZONE env (e.g. 'Asia/Kabul')
 * @returns        UTC Date representing the exact start moment of the slot
 *
 * @example
 * // User in Kabul selects "July 15, 08:00"
 * // Asia/Kabul is UTC+4:30, so 08:00 AFT = 03:30 UTC
 * const startUtc = localSlotToUtc('2026-07-15', 8, 'Asia/Kabul')
 * // → 2026-07-15T03:30:00.000Z
 */
export function localSlotToUtc(date: string, hour: number, timezone: string): Date {
  const paddedHour = String(hour).padStart(2, '0');
  // Build an ISO-like string in the local timezone: "2026-07-15T08:00:00"
  const localDateTimeStr = `${date}T${paddedHour}:00:00`;
  // fromZonedTime converts from the given timezone to UTC
  return fromZonedTime(localDateTimeStr, timezone);
}

/**
 * Returns true if the given UTC slot start time is strictly in the past.
 * Use before activating a slot to reject past-time activations.
 *
 * @example
 * if (isSlotInPast(startUtc)) {
 *   throw new BadRequestException('Cannot activate a slot in the past');
 * }
 */
export function isSlotInPast(startUtc: Date): boolean {
  return startUtc.getTime() < Date.now();
}

/**
 * Formats a UTC slot start time as a human-readable local time range string.
 * Used in notification messages and booking confirmation labels.
 * Converts from UTC back to platform-local time for display.
 *
 * @param startUtc - UTC DateTime of slot start
 * @param timezone - IANA timezone string (e.g. 'Asia/Kabul')
 * @returns Human-readable range like "08:00 – 09:00"
 *
 * @example
 * slotUtcToLabel(new Date('2026-07-15T03:30:00Z'), 'Asia/Kabul')
 * // → "08:00 – 09:00"
 */
export function slotUtcToLabel(startUtc: Date, timezone: string): string {
  const localStart = toZonedTime(startUtc, timezone);
  const startStr = format(localStart, 'HH:mm', { timeZone: timezone });

  // endUtc is startUtc + 1 hour
  const endUtc = new Date(startUtc.getTime() + 60 * 60 * 1000);
  const localEnd = toZonedTime(endUtc, timezone);
  const endStr = format(localEnd, 'HH:mm', { timeZone: timezone });

  return `${startStr} – ${endStr}`;
}

/**
 * Formats a JS Date to a Postgres-compatible DATE string "YYYY-MM-DD" in UTC.
 * Use when building raw SQL queries that filter by a DATE column.
 *
 * @example
 * Prisma.sql`WHERE date = ${toPostgresDate(new Date())}`
 */
export function toPostgresDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
