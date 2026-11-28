import type { ClubArEntry, ClubArPayment, Prisma } from '../../generated/prisma/client.js';

/**
 * AR Ledger repository interface.
 *
 * Architecture:
 * - Service layer calls these methods (never direct Prisma)
 * - DB implementation handles all Prisma operations
 * - All monetary values are Prisma.Decimal (AFN)
 * - No business logic in this interface or its implementation
 */

export interface CreateArEntryData {
  clubId: string;
  bookingId: string;
  clubCutAfn: Prisma.Decimal;
  userFeeAfn: Prisma.Decimal;
}

export interface RecordPaymentData {
  clubId: string;
  amountAfn: Prisma.Decimal;
  recordedById: string;
  note?: string;
}

export interface ArBalance {
  totalOwedAfn: Prisma.Decimal;
  totalPaidAfn: Prisma.Decimal;
  remainingAfn: Prisma.Decimal;
  unsettledEntries: ClubArEntry[];
}

export interface IArLedgerRepo {
  /**
   * Create a new AR entry for an in-person booking.
   * totalOwedAfn = clubCutAfn + userFeeAfn
   * remainingAfn = totalOwedAfn (starts unpaid)
   */
  createEntry(data: CreateArEntryData): Promise<ClubArEntry>;

  /**
   * Find an AR entry by booking ID.
   */
  findByBookingId(bookingId: string): Promise<ClubArEntry | null>;

  /**
   * Find all unsettled AR entries for a club (remainingAfn > 0).
   * Ordered by createdAt ASC (oldest first).
   */
  findUnsettledByClub(clubId: string): Promise<ClubArEntry[]>;

  /**
   * Find all AR entries for a club (settled and unsettled).
   * Ordered by createdAt DESC (newest first).
   */
  findAllByClub(clubId: string): Promise<ClubArEntry[]>;

  /**
   * Update paidAfn and remainingAfn on an AR entry.
   * If remainingAfn reaches zero, sets settledAt to now.
   * Must be called within a transaction by the service layer.
   */
  updatePayment(
    entryId: string,
    newPaidAfn: Prisma.Decimal,
    newRemainingAfn: Prisma.Decimal,
  ): Promise<ClubArEntry>;

  /**
   * Create a payment record.
   * Must be called within a transaction by the service layer.
   */
  createPayment(data: RecordPaymentData): Promise<ClubArPayment>;

  /**
   * Get all payment records for a club.
   * Ordered by createdAt DESC (newest first).
   */
  findPaymentsByClub(clubId: string): Promise<ClubArPayment[]>;

  /**
   * Execute a transaction that records a payment and updates AR entries.
   * This is the atomic operation for recording payments.
   */
  recordPaymentTransaction(
    data: RecordPaymentData,
    entriesToUpdate: Array<{
      entryId: string;
      newPaidAfn: Prisma.Decimal;
      newRemainingAfn: Prisma.Decimal;
    }>,
  ): Promise<{ payment: ClubArPayment; updatedEntries: ClubArEntry[] }>;
}

export const AR_LEDGER_REPO = Symbol('AR_LEDGER_REPO');

// Made with Bob