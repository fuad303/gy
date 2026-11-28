import type { Prisma } from '../generated/prisma/client.js';
import type {
  SlotStatus,
  PaymentMethod,
  PaymentStatus,
  NotificationType,
} from '../generated/prisma/client.js';

// ─────────────────────────────────────────────────────────────────────────────
// RAW SQL TYPES
//
// Every raw SQL query on a hot table (slots, bookings, notifications,
// chat_messages) returns pg driver output — Decimal fields as string,
// booleans sometimes as 't'/'f', dates as Date or string depending on context.
//
// Two interfaces per table:
//   Raw*Row  — exact shape pg driver returns (use as the generic in $queryRaw<>)
//   *Row     — fully cast, camelCase, safe-to-use shape (output of map*Row helpers)
// ─────────────────────────────────────────────────────────────────────────────

// ── Slots ─────────────────────────────────────────────────────────────────────

/** Raw shape returned by the pg driver for slots table queries. */
export interface RawSlotRow {
  id: string;
  club_id: string;
  date: Date | string;
  start_hour: number;
  price_afn: string; // Decimal → string from pg
  status: SlotStatus;
  created_at: Date | string;
  updated_at: Date | string;
}

/** Fully cast, camelCase shape after mapSlotRow(). */
export interface SlotRow {
  id: string;
  clubId: string;
  date: Date;
  startHour: number;
  priceAfn: Prisma.Decimal;
  status: SlotStatus;
  createdAt: Date;
  updatedAt: Date;
}

// ── Bookings ──────────────────────────────────────────────────────────────────

/** Raw shape returned by the pg driver for bookings table queries. */
export interface RawBookingRow {
  id: string;
  slot_id: string;
  player_id: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  total_afn: string;
  platform_cut_percent: string;
  platform_cut_afn: string;
  club_amount_afn: string;
  gateway_name: string | null;
  gateway_transaction_id: string | null;
  in_person_confirmed_by_id: string | null;
  in_person_confirmed_at: Date | string | null;
  cancelled_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

/** Fully cast, camelCase shape after mapBookingRow(). */
export interface BookingRow {
  id: string;
  slotId: string;
  playerId: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalAfn: Prisma.Decimal;
  platformCutPercent: Prisma.Decimal;
  platformCutAfn: Prisma.Decimal;
  clubAmountAfn: Prisma.Decimal;
  gatewayName: string | null;
  gatewayTransactionId: string | null;
  inPersonConfirmedById: string | null;
  inPersonConfirmedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// ── Notifications ─────────────────────────────────────────────────────────────

/** Raw shape returned by the pg driver for notifications table queries. */
export interface RawNotificationRow {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  is_read: boolean | string; // pg may return 't'/'f' in some drivers
  metadata: string | object | null;
  created_at: Date | string;
}

/** Fully cast, camelCase shape after mapNotificationRow(). */
export interface NotificationRow {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  isRead: boolean;
  metadata: object | null;
  createdAt: Date;
}

// ── Chat Messages ─────────────────────────────────────────────────────────────

/** Raw shape returned by the pg driver for chat_messages table queries. */
export interface RawChatMessageRow {
  id: string;
  match_request_id: string;
  sender_id: string;
  body: string;
  sent_at: Date | string;
}

/** Fully cast, camelCase shape after mapChatMessageRow(). */
export interface ChatMessageRow {
  id: string;
  matchRequestId: string;
  senderId: string;
  body: string;
  sentAt: Date;
}
