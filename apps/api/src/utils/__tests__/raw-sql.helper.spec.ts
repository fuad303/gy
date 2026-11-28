import { Prisma } from '../../generated/prisma/client.js';
import {
  castDecimal,
  castBool,
  castDate,
  castDateRequired,
  mapSlotRow,
  mapBookingRow,
  mapNotificationRow,
  mapChatMessageRow,
} from '../raw-sql.helper.js';
import type { RawSlotRow, RawBookingRow, RawNotificationRow, RawChatMessageRow } from '../raw-sql.types.js';

describe('castDecimal', () => {
  it('casts a numeric string to Prisma.Decimal', () => {
    const result = castDecimal('123.45');
    expect(result).toBeInstanceOf(Prisma.Decimal);
    expect(result.toFixed(2)).toBe('123.45');
  });

  it('returns 0 for null', () => {
    expect(castDecimal(null).toNumber()).toBe(0);
  });

  it('returns 0 for undefined', () => {
    expect(castDecimal(undefined).toNumber()).toBe(0);
  });

  it('returns 0 for empty string', () => {
    expect(castDecimal('').toNumber()).toBe(0);
  });

  it('casts "0.00" correctly', () => {
    expect(castDecimal('0.00').toNumber()).toBe(0);
  });
});

describe('castBool', () => {
  it('returns true for boolean true', () => expect(castBool(true)).toBe(true));
  it('returns false for boolean false', () => expect(castBool(false)).toBe(false));
  it('returns true for string "t"', () => expect(castBool('t')).toBe(true));
  it('returns true for string "true"', () => expect(castBool('true')).toBe(true));
  it('returns true for string "TRUE"', () => expect(castBool('TRUE')).toBe(true));
  it('returns true for string "1"', () => expect(castBool('1')).toBe(true));
  it('returns false for string "f"', () => expect(castBool('f')).toBe(false));
  it('returns false for string "false"', () => expect(castBool('false')).toBe(false));
  it('returns false for null', () => expect(castBool(null)).toBe(false));
  it('returns false for undefined', () => expect(castBool(undefined)).toBe(false));
  it('returns true for number 1', () => expect(castBool(1)).toBe(true));
  it('returns false for number 0', () => expect(castBool(0)).toBe(false));
});

describe('castDate', () => {
  it('returns the same Date object if given a Date', () => {
    const d = new Date('2025-06-15T10:00:00.000Z');
    expect(castDate(d)).toEqual(d);
  });

  it('parses a valid ISO string', () => {
    const result = castDate('2025-06-15T10:00:00.000Z');
    expect(result).toBeInstanceOf(Date);
    expect(result!.getUTCFullYear()).toBe(2025);
  });

  it('returns null for null', () => {
    expect(castDate(null)).toBeNull();
  });

  it('returns null for undefined', () => {
    expect(castDate(undefined)).toBeNull();
  });

  it('returns null for invalid date string', () => {
    expect(castDate('not-a-date')).toBeNull();
  });
});

describe('castDateRequired', () => {
  it('returns a Date for valid input', () => {
    const result = castDateRequired('2025-06-15T10:00:00.000Z', 'created_at');
    expect(result).toBeInstanceOf(Date);
  });

  it('throws for null', () => {
    expect(() => castDateRequired(null, 'created_at')).toThrow();
  });
});

describe('mapSlotRow', () => {
  const raw: RawSlotRow = {
    id: 'slot-1',
    club_id: 'club-1',
    date: '2025-06-15T00:00:00.000Z',
    start_hour: 10,
    price_afn: '500.00',
    status: 'AVAILABLE',
    created_at: '2025-06-01T00:00:00.000Z',
    updated_at: '2025-06-01T00:00:00.000Z',
  };

  it('maps all fields correctly', () => {
    const result = mapSlotRow(raw);
    expect(result.id).toBe('slot-1');
    expect(result.clubId).toBe('club-1');
    expect(result.startHour).toBe(10);
    expect(result.priceAfn).toBeInstanceOf(Prisma.Decimal);
    expect(result.priceAfn.toFixed(2)).toBe('500.00');
    expect(result.status).toBe('AVAILABLE');
    expect(result.date).toBeInstanceOf(Date);
  });
});

describe('mapBookingRow', () => {
  const raw: RawBookingRow = {
    id: 'booking-1',
    slot_id: 'slot-1',
    player_id: 'user-1',
    payment_method: 'ONLINE',
    payment_status: 'PAID',
    total_afn: '500.00',
    platform_cut_percent: '5.00',
    platform_cut_afn: '25.00',
    club_amount_afn: '475.00',
    gateway_name: 'hesabpay',
    gateway_transaction_id: 'txn-123',
    in_person_confirmed_by_id: null,
    in_person_confirmed_at: null,
    cancelled_at: null,
    created_at: '2025-06-01T00:00:00.000Z',
    updated_at: '2025-06-01T00:00:00.000Z',
  };

  it('maps all money fields to Prisma.Decimal', () => {
    const result = mapBookingRow(raw);
    expect(result.totalAfn.toFixed(2)).toBe('500.00');
    expect(result.platformCutPercent.toFixed(2)).toBe('5.00');
    expect(result.platformCutAfn.toFixed(2)).toBe('25.00');
    expect(result.clubAmountAfn.toFixed(2)).toBe('475.00');
  });

  it('maps null optional fields correctly', () => {
    const result = mapBookingRow(raw);
    expect(result.inPersonConfirmedById).toBeNull();
    expect(result.inPersonConfirmedAt).toBeNull();
    expect(result.cancelledAt).toBeNull();
  });
});

describe('mapNotificationRow', () => {
  const raw: RawNotificationRow = {
    id: 'notif-1',
    user_id: 'user-1',
    type: 'BOOKING_CONFIRMED',
    title: 'Booking confirmed',
    body: 'Your booking is confirmed',
    is_read: false,
    metadata: '{"bookingId":"booking-1"}',
    created_at: '2025-06-01T00:00:00.000Z',
  };

  it('maps is_read boolean correctly', () => {
    expect(mapNotificationRow(raw).isRead).toBe(false);
    expect(mapNotificationRow({ ...raw, is_read: 't' }).isRead).toBe(true);
    expect(mapNotificationRow({ ...raw, is_read: true }).isRead).toBe(true);
  });

  it('parses JSON metadata string', () => {
    const result = mapNotificationRow(raw);
    expect(result.metadata).toEqual({ bookingId: 'booking-1' });
  });

  it('handles null metadata', () => {
    const result = mapNotificationRow({ ...raw, metadata: null });
    expect(result.metadata).toBeNull();
  });
});

describe('mapChatMessageRow', () => {
  const raw: RawChatMessageRow = {
    id: 'msg-1',
    match_request_id: 'match-1',
    sender_id: 'user-1',
    body: 'Hello!',
    sent_at: '2025-06-01T10:00:00.000Z',
  };

  it('maps all fields correctly', () => {
    const result = mapChatMessageRow(raw);
    expect(result.id).toBe('msg-1');
    expect(result.matchRequestId).toBe('match-1');
    expect(result.senderId).toBe('user-1');
    expect(result.body).toBe('Hello!');
    expect(result.sentAt).toBeInstanceOf(Date);
  });
});
