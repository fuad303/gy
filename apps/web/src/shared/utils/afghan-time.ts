import { toZonedTime, format } from 'date-fns-tz';

const KABUL_TZ = 'Asia/Kabul';

/**
 * Get current date in Afghanistan timezone as YYYY-MM-DD string
 * @returns Date string in Afghanistan timezone
 */
export function getAfghanDateString(): string {
  return format(toZonedTime(new Date(), KABUL_TZ), 'yyyy-MM-dd', { timeZone: KABUL_TZ });
}

/**
 * Get current time as Date object in Afghanistan timezone
 * @returns Date object representing current time in Afghanistan
 */
export function getAfghanTime(): Date {
  return toZonedTime(new Date(), KABUL_TZ);
}

/**
 * Format a date to Afghanistan timezone with date and time
 * @param date - Date object or ISO string
 * @returns Formatted string: "dd MMM yyyy, HH:mm"
 */
export function formatAfghanDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(toZonedTime(d, KABUL_TZ), 'dd MMM yyyy, HH:mm', { timeZone: KABUL_TZ });
}

/**
 * Format a date to Afghanistan timezone time only
 * @param date - Date object or ISO string
 * @returns Formatted string: "HH:mm"
 */
export function formatAfghanTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(toZonedTime(d, KABUL_TZ), 'HH:mm', { timeZone: KABUL_TZ });
}

// Made with Bob
