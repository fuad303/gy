// ─────────────────────────────────────────────────────────────────────────────
// SLOT HELPER — COMPREHENSIVE TIMEZONE EDGE CASE TESTS
//
// This test suite validates that slot time handling is correct regardless of:
//   - Where the server is physically hosted (Germany, India, US, etc.)
//   - What the server's local clock says
//   - DST transitions (Afghanistan has no DST, but the server timezone might)
//
// THE CORE GUARANTEE:
//   localSlotToUtc('2026-07-15', 8, 'Asia/Kabul') must ALWAYS produce
//   2026-07-15T03:30:00.000Z — on every server, in every timezone, forever.
//
// WHY THIS MATTERS:
//   Server in Germany (UTC+2 summer): local midnight = 22:00 UTC prev day
//   Server in India   (UTC+5:30):     local midnight = 18:30 UTC prev day
//   Server in US/EST  (UTC-5):        local midnight = 05:00 UTC
//   None of this should affect the result. UTC is UTC.
// ─────────────────────────────────────────────────────────────────────────────

import {
  localSlotToUtc,
  isSlotInPast,
  slotUtcToLabel,
  toPostgresDate,
} from '../slot.helper.js';

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const AFT   = 'Asia/Kabul';    // UTC+4:30 — Afghanistan (no DST)
const IST   = 'Asia/Kolkata';  // UTC+5:30 — India       (no DST)
const CET   = 'Europe/Berlin'; // UTC+1/+2 — Germany     (has DST)
const EST   = 'America/New_York'; // UTC-5/-4 — US East  (has DST)
const DUBAI = 'Asia/Dubai';    // UTC+4    — UAE         (no DST)

// ─────────────────────────────────────────────────────────────────────────────
// 1. localSlotToUtc — THE CORE CONVERSION
// ─────────────────────────────────────────────────────────────────────────────

describe('localSlotToUtc — Afghanistan (UTC+4:30)', () => {
  it('08:00 AFT → 03:30 UTC (the canonical platform case)', () => {
    const result = localSlotToUtc('2026-07-15', 8, AFT);
    expect(result.toISOString()).toBe('2026-07-15T03:30:00.000Z');
  });

  it('14:00 AFT → 09:30 UTC', () => {
    const result = localSlotToUtc('2026-12-25', 14, AFT);
    expect(result.toISOString()).toBe('2026-12-25T09:30:00.000Z');
  });

  it('23:00 AFT → 18:30 UTC (same calendar day)', () => {
    const result = localSlotToUtc('2026-07-15', 23, AFT);
    expect(result.toISOString()).toBe('2026-07-15T18:30:00.000Z');
  });

  it('00:00 AFT → 19:30 UTC the PREVIOUS calendar day', () => {
    // This is the most critical edge case:
    // Afghan midnight is 4h30m AHEAD of UTC, so 00:00 AFT = 19:30 UTC previous day.
    // If you used server local time (Germany = UTC+2), you'd get a different answer.
    const result = localSlotToUtc('2026-07-15', 0, AFT);
    expect(result.toISOString()).toBe('2026-07-14T19:30:00.000Z');
    // The UTC date is July 14, not July 15 — critical for expiry queries
    expect(result.getUTCDate()).toBe(14);
    expect(result.getUTCHours()).toBe(19);
    expect(result.getUTCMinutes()).toBe(30);
  });

  it('01:00 AFT → 20:30 UTC the previous day', () => {
    const result = localSlotToUtc('2026-07-15', 1, AFT);
    expect(result.toISOString()).toBe('2026-07-14T20:30:00.000Z');
  });

  it('04:00 AFT → 23:30 UTC the previous day (still rolls back)', () => {
    // 04:00 - 4:30 = 23:30 previous day
    const result = localSlotToUtc('2026-07-15', 4, AFT);
    expect(result.toISOString()).toBe('2026-07-14T23:30:00.000Z');
  });

  it('05:00 AFT → 00:30 UTC same day (crosses midnight boundary)', () => {
    // 05:00 AFT - 4:30 = 00:30 UTC — stays on same calendar day
    const result = localSlotToUtc('2026-07-15', 5, AFT);
    expect(result.toISOString()).toBe('2026-07-15T00:30:00.000Z');
    expect(result.getUTCDate()).toBe(15); // same day now
  });

  it('produces the same result on any hypothetical server timezone', () => {
    // The function should produce identical output regardless of where
    // the server is running. We simulate this by verifying the raw UTC
    // milliseconds are the same for a known reference point.
    const result = localSlotToUtc('2026-07-15', 8, AFT);
    // 2026-07-15T03:30:00.000Z in ms since epoch
    const expectedMs = Date.UTC(2026, 6, 15, 3, 30, 0, 0); // July=6 (0-indexed)
    expect(result.getTime()).toBe(expectedMs);
  });
});

describe('localSlotToUtc — Server location simulation', () => {
  // These tests prove the conversion is immune to server timezone by
  // testing the same local AFT time produces the same UTC output.
  // The function uses date-fns-tz (IANA) — not server local time.

  it('same AFT slot always produces same UTC regardless of hypothetical server offset', () => {
    // "2026-07-15 08:00 Asia/Kabul" must always equal 2026-07-15T03:30:00Z
    // Whether the server is in Germany (UTC+2), India (UTC+5:30), or US (UTC-5)
    const utcResult = localSlotToUtc('2026-07-15', 8, AFT);
    const expectedUtcMs = Date.UTC(2026, 6, 15, 3, 30, 0, 0);

    // This single assertion would fail if the function used server local time
    // instead of the IANA timezone — proving our fix is correct
    expect(utcResult.getTime()).toBe(expectedUtcMs);
    expect(utcResult.getUTCHours()).toBe(3);
    expect(utcResult.getUTCMinutes()).toBe(30);
  });

  it('the old bug: server local midnight ≠ UTC midnight ≠ AFT midnight', () => {
    // Demonstrates WHY we cannot use server local time:
    // At the moment "2026-07-15T00:00" local time on a Germany server (UTC+2):
    //   - Server local midnight = 2026-07-14T22:00 UTC
    //   - AFT midnight          = 2026-07-14T19:30 UTC  ← correct
    //   - UTC midnight          = 2026-07-15T00:00 UTC
    // All three are different. Our function returns AFT midnight (correct).
    const aftMidnight = localSlotToUtc('2026-07-15', 0, AFT);
    const utcMidnight = new Date('2026-07-15T00:00:00.000Z');

    // AFT midnight is NOT the same as UTC midnight
    expect(aftMidnight.getTime()).not.toBe(utcMidnight.getTime());
    // AFT midnight is 4h30m before UTC midnight → previous UTC day
    expect(aftMidnight.toISOString()).toBe('2026-07-14T19:30:00.000Z');
  });
});

describe('localSlotToUtc — Other timezone correctness (future expansion)', () => {
  it('India (UTC+5:30): 08:00 IST → 02:30 UTC', () => {
    const result = localSlotToUtc('2026-07-15', 8, IST);
    expect(result.getUTCHours()).toBe(2);
    expect(result.getUTCMinutes()).toBe(30);
  });

  it('Germany summer (UTC+2): 08:00 CET → 06:00 UTC', () => {
    // July = CEST = UTC+2
    const result = localSlotToUtc('2026-07-15', 8, CET);
    expect(result.getUTCHours()).toBe(6);
    expect(result.getUTCMinutes()).toBe(0);
  });

  it('Germany winter (UTC+1): 08:00 CET → 07:00 UTC (DST aware)', () => {
    // January = CET = UTC+1
    const result = localSlotToUtc('2026-01-15', 8, CET);
    expect(result.getUTCHours()).toBe(7);
    expect(result.getUTCMinutes()).toBe(0);
  });

  it('US East summer (UTC-4): 08:00 EDT → 12:00 UTC', () => {
    // July = EDT = UTC-4
    const result = localSlotToUtc('2026-07-15', 8, EST);
    expect(result.getUTCHours()).toBe(12);
    expect(result.getUTCMinutes()).toBe(0);
  });

  it('Dubai (UTC+4): 08:00 GST → 04:00 UTC', () => {
    const result = localSlotToUtc('2026-07-15', 8, DUBAI);
    expect(result.getUTCHours()).toBe(4);
    expect(result.getUTCMinutes()).toBe(0);
  });
});

describe('localSlotToUtc — DST transition edge cases', () => {
  it('Germany DST spring-forward: 29 Mar 2026 (clocks go forward 02:00→03:00)', () => {
    // Before Mar 29: CET (UTC+1) → 08:00 - 1h = 07:00 UTC
    const before = localSlotToUtc('2026-03-28', 8, CET);
    expect(before.getUTCHours()).toBe(7);

    // Mar 29 and after: CEST (UTC+2) → 08:00 - 2h = 06:00 UTC
    const after = localSlotToUtc('2026-03-29', 8, CET);
    expect(after.getUTCHours()).toBe(6);
  });

  it('Germany DST fall-back: 25 Oct 2026 (clocks go back 03:00→02:00)', () => {
    // 08:00 after fall-back is CET (UTC+1) → 08:00 - 1h = 07:00 UTC
    const result = localSlotToUtc('2026-10-25', 8, CET);
    expect(result.getUTCHours()).toBe(7);
  });

  it('Afghanistan has no DST — offset is always UTC+4:30 year round', () => {
    const summer = localSlotToUtc('2026-07-15', 8, AFT);
    const winter = localSlotToUtc('2026-01-15', 8, AFT);
    // Both must produce the same UTC hour — no DST in Afghanistan
    expect(summer.getUTCHours()).toBe(3);
    expect(summer.getUTCMinutes()).toBe(30);
    expect(winter.getUTCHours()).toBe(3);
    expect(winter.getUTCMinutes()).toBe(30);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. isSlotInPast — EXPIRY DETECTION
// ─────────────────────────────────────────────────────────────────────────────

describe('isSlotInPast', () => {
  it('returns true for a UTC time clearly in the past', () => {
    expect(isSlotInPast(new Date('2020-01-01T00:00:00.000Z'))).toBe(true);
  });

  it('returns false for a UTC time clearly in the future', () => {
    expect(isSlotInPast(new Date('2099-01-01T00:00:00.000Z'))).toBe(false);
  });

  it('works correctly for a slot that just started 1 second ago', () => {
    const oneSecondAgo = new Date(Date.now() - 1000);
    expect(isSlotInPast(oneSecondAgo)).toBe(true);
  });

  it('returns false for a slot starting in 1 second', () => {
    const oneSecondFromNow = new Date(Date.now() + 1000);
    expect(isSlotInPast(oneSecondFromNow)).toBe(false);
  });

  it('correctly identifies expired slot: 08:00 AFT that has passed in UTC', () => {
    // A slot at 08:00 AFT on 2020-01-01 = 2020-01-01T03:30:00Z — clearly past
    const startUtc = localSlotToUtc('2020-01-01', 8, AFT);
    expect(isSlotInPast(startUtc)).toBe(true);
  });

  it('correctly identifies future slot: 08:00 AFT in 2099', () => {
    const startUtc = localSlotToUtc('2099-01-01', 8, AFT);
    expect(isSlotInPast(startUtc)).toBe(false);
  });

  it('is immune to server timezone — compares raw UTC ms only', () => {
    // Date.now() is always UTC milliseconds, and startUtc.getTime() is also
    // UTC milliseconds. Server timezone has zero effect on this comparison.
    const past = new Date(Date.now() - 5000);
    const future = new Date(Date.now() + 5000);
    expect(isSlotInPast(past)).toBe(true);
    expect(isSlotInPast(future)).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. slotUtcToLabel — DISPLAY CONVERSION (UTC → LOCAL)
// ─────────────────────────────────────────────────────────────────────────────

describe('slotUtcToLabel — UTC to local display', () => {
  it('03:30 UTC → "08:00 – 09:00" in Asia/Kabul', () => {
    const startUtc = new Date('2026-07-15T03:30:00.000Z');
    expect(slotUtcToLabel(startUtc, AFT)).toBe('08:00 – 09:00');
  });

  it('09:30 UTC → "14:00 – 15:00" in Asia/Kabul', () => {
    const startUtc = new Date('2026-12-25T09:30:00.000Z');
    expect(slotUtcToLabel(startUtc, AFT)).toBe('14:00 – 15:00');
  });

  it('18:30 UTC → "23:00 – 00:00" in Asia/Kabul (end wraps to midnight)', () => {
    const startUtc = new Date('2026-07-15T18:30:00.000Z');
    expect(slotUtcToLabel(startUtc, AFT)).toBe('23:00 – 00:00');
  });

  it('19:30 UTC (prev day) → "00:00 – 01:00" in Asia/Kabul (midnight slot)', () => {
    // 2026-07-14T19:30 UTC = 2026-07-15T00:00 AFT
    const startUtc = new Date('2026-07-14T19:30:00.000Z');
    expect(slotUtcToLabel(startUtc, AFT)).toBe('00:00 – 01:00');
  });

  it('roundtrip: localSlotToUtc → slotUtcToLabel returns original hour', () => {
    // Whatever hour a user submits, they should see the same hour back
    for (const hour of [0, 1, 5, 8, 12, 14, 19, 22, 23]) {
      const startUtc = localSlotToUtc('2026-07-15', hour, AFT);
      const label = slotUtcToLabel(startUtc, AFT);
      const expectedStart = String(hour).padStart(2, '0');
      const expectedEnd = String((hour + 1) % 24).padStart(2, '0');
      expect(label).toBe(`${expectedStart}:00 – ${expectedEnd}:00`);
    }
  });

  it('displays correctly in India timezone (UTC+5:30)', () => {
    // 02:30 UTC = 08:00 IST
    const startUtc = new Date('2026-07-15T02:30:00.000Z');
    expect(slotUtcToLabel(startUtc, IST)).toBe('08:00 – 09:00');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. toPostgresDate — UTC DATE FORMATTING
// ─────────────────────────────────────────────────────────────────────────────

describe('toPostgresDate', () => {
  it('formats a UTC date as YYYY-MM-DD', () => {
    expect(toPostgresDate(new Date('2025-06-15T12:30:00.000Z'))).toBe('2025-06-15');
  });

  it('pads single-digit month and day', () => {
    expect(toPostgresDate(new Date('2025-01-05T00:00:00.000Z'))).toBe('2025-01-05');
  });

  it('uses UTC date — not affected by time portion', () => {
    // 23:59 UTC on June 15 is still June 15 in UTC
    expect(toPostgresDate(new Date('2025-06-15T23:59:59.999Z'))).toBe('2025-06-15');
  });

  it('handles year boundary correctly', () => {
    expect(toPostgresDate(new Date('2025-12-31T23:59:00.000Z'))).toBe('2025-12-31');
    expect(toPostgresDate(new Date('2026-01-01T00:00:00.000Z'))).toBe('2026-01-01');
  });

  it('is immune to server timezone — 23:30 UTC is still the UTC date', () => {
    // On a Germany server (UTC+2), 23:30 UTC = 01:30 next day local
    // But toPostgresDate must return the UTC date (June 15), not the local date (June 16)
    const date = new Date('2025-06-15T23:30:00.000Z');
    expect(toPostgresDate(date)).toBe('2025-06-15');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. INTEGRATION — FULL SLOT LIFECYCLE
// ─────────────────────────────────────────────────────────────────────────────

describe('Full lifecycle: create → store → display → expire', () => {
  it('slot created at 08:00 AFT stores correctly and displays correctly', () => {
    // Step 1: User in Kabul selects 08:00 (far-future date so isSlotInPast stays false)
    const startUtc = localSlotToUtc('2099-07-15', 8, AFT);
    const endUtc   = new Date(startUtc.getTime() + 60 * 60 * 1000);

    // Step 2: What gets stored in DB
    expect(startUtc.toISOString()).toBe('2099-07-15T03:30:00.000Z');
    expect(endUtc.toISOString()).toBe('2099-07-15T04:30:00.000Z');

    // Step 3: Expiry check — slot hasn't started yet (future)
    expect(isSlotInPast(startUtc)).toBe(false);

    // Step 4: Display — user sees 08:00 – 09:00 in their local time
    expect(slotUtcToLabel(startUtc, AFT)).toBe('08:00 – 09:00');
  });

  it('slot at 23:00 AFT — crosses UTC midnight but stays on correct local day', () => {
    // User selects July 15, 23:00 AFT
    const startUtc = localSlotToUtc('2026-07-15', 23, AFT);
    const endUtc   = new Date(startUtc.getTime() + 60 * 60 * 1000);

    // In UTC: start = July 15 18:30, end = July 15 19:30
    expect(startUtc.toISOString()).toBe('2026-07-15T18:30:00.000Z');
    expect(endUtc.toISOString()).toBe('2026-07-15T19:30:00.000Z');

    // Display shows 23:00 – 00:00 (wraps to midnight, correct)
    expect(slotUtcToLabel(startUtc, AFT)).toBe('23:00 – 00:00');
  });

  it('midnight slot (00:00 AFT on July 15) is stored on UTC July 14 — correct for expiry', () => {
    // User selects July 15, 00:00 AFT
    const startUtc = localSlotToUtc('2026-07-15', 0, AFT);

    // Stored as July 14, 19:30 UTC — this is CORRECT
    // The expiry query (startUtc < NOW()) will correctly release this slot
    // at 19:30 UTC on July 14, which is exactly 00:00 AFT on July 15
    expect(startUtc.toISOString()).toBe('2026-07-14T19:30:00.000Z');
    expect(slotUtcToLabel(startUtc, AFT)).toBe('00:00 – 01:00');
  });

  it('expiry detection: slot at 08:00 AFT is expired after 03:30 UTC passes', () => {
    // Simulating: it is now 04:00 UTC (= 08:30 AFT) — slot has started
    // We fake "now" by creating a startUtc that is 30 minutes in the past
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);
    expect(isSlotInPast(thirtyMinsAgo)).toBe(true);

    // And a slot starting in 30 mins is not expired
    const thirtyMinsFromNow = new Date(Date.now() + 30 * 60 * 1000);
    expect(isSlotInPast(thirtyMinsFromNow)).toBe(false);
  });

  it('old bug simulation: comparing AFT hour 8 against UTC hour 4 would be WRONG', () => {
    // This test documents the bug we FIXED.
    // OLD code: WHERE startHour < getUTCHours()
    // At 04:00 UTC (= 08:30 AFT), a slot with startHour=8 should be expired.
    // OLD comparison: 8 < 4 → FALSE → slot NOT released ← BUG
    // NEW code: WHERE startUtc < NOW() → 03:30Z < 04:00Z → TRUE → slot released ✓
    const slotStartUtc = localSlotToUtc('2026-07-15', 8, AFT); // 03:30 UTC
    const fakeNow = new Date('2026-07-15T04:00:00.000Z'); // 04:00 UTC = 08:30 AFT

    // New approach: direct UTC comparison — CORRECT
    const isExpiredNewWay = slotStartUtc.getTime() < fakeNow.getTime();
    expect(isExpiredNewWay).toBe(true);

    // Old approach simulation: compare AFT hour against UTC hour — WRONG
    const aftHour = 8; // startHour stored in old schema
    const utcHour = fakeNow.getUTCHours(); // 4
    const isExpiredOldWay = aftHour < utcHour; // 8 < 4 = false
    expect(isExpiredOldWay).toBe(false); // WRONG — slot would NOT be released

    // This proves the new approach is correct and the old one was broken
    expect(isExpiredNewWay).not.toBe(isExpiredOldWay);
  });
});
