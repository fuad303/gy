import { Prisma } from '../generated/prisma/client.js';
import type {
  RawSlotRow,
  SlotRow,
  RawBookingRow,
  BookingRow,
  RawNotificationRow,
  NotificationRow,
  RawChatMessageRow,
  ChatMessageRow,
} from './raw-sql.types.js';

// ─────────────────────────────────────────────────────────────────────────────
// RAW SQL CASTING HELPERS
//
// The pg driver returns Decimal fields as strings, booleans sometimes as
// 't'/'f', and dates as Date objects or ISO strings depending on context.
// These helpers normalise that into safe, typed values.
//
// Usage:
//   const rows = await db.$queryRaw<RawSlotRow[]>(Prisma.sql`SELECT ...`);
//   return rows.map(mapSlotRow);
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Casts a raw SQL money field (returned as string by pg driver) to Prisma.Decimal.
 * Always use this when reading price_afn, total_afn, platform_cut_afn,
 * club_amount_afn, fee_amount_afn from raw query results.
 */
export function castDecimal(value: string | null | undefined): Prisma.Decimal {
  if (value === null || value === undefined || value === '') {
    return new Prisma.Decimal(0);
  }
  return new Prisma.Decimal(value);
}

/**
 * Casts a raw SQL boolean field to a safe JS boolean.
 * Handles true/false, 't'/'f', 'true'/'false', 1/0.
 */
export function castBool(value: boolean | string | number | null | undefined): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  const lower = String(value).toLowerCase().trim();
  return lower === 't' || lower === 'true' || lower === '1' || lower === 'yes';
}

/**
 * Casts a raw SQL timestamp field to a JS Date.
 * Returns null if the value is null/undefined (for nullable timestamp columns).
 */
export function castDate(value: Date | string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Casts a raw SQL timestamp field to a JS Date.
 * Throws if the value is null/undefined (for non-nullable columns like created_at).
 */
export function castDateRequired(value: Date | string | null | undefined, field: string): Date {
  const d = castDate(value);
  if (d === null) throw new Error(`Required date field "${field}" was null in raw SQL result`);
  return d;
}

/**
 * Maps a raw pg driver result row for the slots table to a fully typed SlotRow.
 * Apply to every row returned by a $queryRaw on the slots table.
 */
export function mapSlotRow(row: RawSlotRow): SlotRow {
  return {
    id: row.id,
    clubId: row.club_id,
    date: castDateRequired(row.date, 'date'),
    startHour: Number(row.start_hour),
    priceAfn: castDecimal(row.price_afn),
    status: row.status,
    createdAt: castDateRequired(row.created_at, 'created_at'),
    updatedAt: castDateRequired(row.updated_at, 'updated_at'),
  };
}

/**
 * Maps a raw pg driver result row for the bookings table to a fully typed BookingRow.
 * Apply to every row returned by a $queryRaw on the bookings table.
 */
export function mapBookingRow(row: RawBookingRow): BookingRow {
  return {
    id: row.id,
    slotId: row.slot_id,
    playerId: row.player_id,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    totalAfn: castDecimal(row.total_afn),
    platformCutPercent: castDecimal(row.platform_cut_percent),
    platformCutAfn: castDecimal(row.platform_cut_afn),
    clubAmountAfn: castDecimal(row.club_amount_afn),
    gatewayName: row.gateway_name ?? null,
    gatewayTransactionId: row.gateway_transaction_id ?? null,
    inPersonConfirmedById: row.in_person_confirmed_by_id ?? null,
    inPersonConfirmedAt: castDate(row.in_person_confirmed_at),
    cancelledAt: castDate(row.cancelled_at),
    createdAt: castDateRequired(row.created_at, 'created_at'),
    updatedAt: castDateRequired(row.updated_at, 'updated_at'),
  };
}

/**
 * Maps a raw pg driver result row for the notifications table to a fully typed NotificationRow.
 * Apply to every row returned by a $queryRaw on the notifications table.
 */
export function mapNotificationRow(row: RawNotificationRow): NotificationRow {
  let metadata: object | null = null;
  if (row.metadata !== null && row.metadata !== undefined) {
    if (typeof row.metadata === 'string') {
      try {
        metadata = JSON.parse(row.metadata) as object;
      } catch {
        metadata = null;
      }
    } else {
      metadata = row.metadata as object;
    }
  }

  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    body: row.body,
    isRead: castBool(row.is_read),
    metadata,
    createdAt: castDateRequired(row.created_at, 'created_at'),
  };
}

/**
 * Maps a raw pg driver result row for the chat_messages table to a fully typed ChatMessageRow.
 * Apply to every row returned by a $queryRaw on the chat_messages table.
 */
export function mapChatMessageRow(row: RawChatMessageRow): ChatMessageRow {
  return {
    id: row.id,
    matchRequestId: row.match_request_id,
    senderId: row.sender_id,
    body: row.body,
    sentAt: castDateRequired(row.sent_at, 'sent_at'),
  };
}
