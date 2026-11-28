import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { ClubArEntry, ClubArPayment } from '../generated/prisma/client.js';
import type { IArLedgerRepo, ArBalance } from './repo/ar-ledger.repo.js';
import { AR_LEDGER_REPO } from './repo/ar-ledger.repo.js';
import { toDecimal } from '../utils/money.helper.js';

/**
 * ArLedgerService — Business logic for Accounts Receivable ledger.
 *
 * Architecture (AGENTS.md):
 * - Service layer contains all business logic
 * - Calls repo interface methods (never direct Prisma)
 * - All monetary calculations use Prisma.Decimal
 *
 * AR Ledger Rules:
 * - One entry per in-person booking (only if fees > 0)
 * - Payments are allocated oldest-first across unsettled entries
 * - Entry is settled when remainingAfn reaches zero
 * - All operations are atomic via Prisma transactions
 */
@Injectable()
export class ArLedgerService {
  constructor(@Inject(AR_LEDGER_REPO) private readonly repo: IArLedgerRepo) {}

  /**
   * Create an AR entry for an in-person booking.
   * Called by BookingsService after an in-person booking is confirmed.
   *
   * totalOwedAfn = clubCutAfn + userFeeAfn
   * remainingAfn = totalOwedAfn (starts unpaid)
   *
   * @param clubId - The club that owes the money
   * @param bookingId - The booking this entry is for
   * @param clubCutAfn - Platform cut owed by club
   * @param userFeeAfn - User fee club collected on platform's behalf
   * @returns The created AR entry
   */
  async createEntry(
    clubId: string,
    bookingId: string,
    clubCutAfn: Prisma.Decimal,
    userFeeAfn: Prisma.Decimal,
  ): Promise<ClubArEntry> {
    // Only create entry if there's actually money owed
    const totalOwed = clubCutAfn.add(userFeeAfn);
    if (totalOwed.lte(0)) {
      throw new BadRequestException('Cannot create AR entry with zero or negative amount');
    }

    return this.repo.createEntry({
      clubId,
      bookingId,
      clubCutAfn,
      userFeeAfn,
    });
  }

  /**
   * Record a payment (partial or full) against a club's AR balance.
   * Updates paidAfn on all unsettled entries oldest-first until amount exhausted.
   * Marks each entry settled when remainingAfn reaches zero.
   * Admin-only operation.
   *
   * @param clubId - The club making the payment
   * @param amountAfn - The payment amount
   * @param adminId - The admin recording the payment
   * @param note - Optional note about the payment
   * @returns The created payment record
   */
  async recordPayment(
    clubId: string,
    amountAfn: Prisma.Decimal,
    adminId: string,
    note?: string,
  ): Promise<ClubArPayment> {
    if (amountAfn.lte(0)) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    // Get all unsettled entries for this club (oldest first)
    const unsettledEntries = await this.repo.findUnsettledByClub(clubId);

    if (unsettledEntries.length === 0) {
      throw new BadRequestException(`Club ${clubId} has no outstanding AR balance`);
    }

    // Calculate how to allocate the payment across entries
    let remainingPayment = amountAfn;
    const entriesToUpdate: Array<{
      entryId: string;
      newPaidAfn: Prisma.Decimal;
      newRemainingAfn: Prisma.Decimal;
    }> = [];

    for (const entry of unsettledEntries) {
      if (remainingPayment.lte(0)) break;

      const amountToApply = Prisma.Decimal.min(remainingPayment, entry.remainingAfn);
      const newPaidAfn = entry.paidAfn.add(amountToApply);
      const newRemainingAfn = entry.remainingAfn.sub(amountToApply);

      entriesToUpdate.push({
        entryId: entry.id,
        newPaidAfn,
        newRemainingAfn,
      });

      remainingPayment = remainingPayment.sub(amountToApply);
    }

    // Execute the transaction atomically
    const result = await this.repo.recordPaymentTransaction(
      {
        clubId,
        amountAfn,
        recordedById: adminId,
        note,
      },
      entriesToUpdate,
    );

    return result.payment;
  }

  /**
   * Get the full AR summary for a club.
   * Returns total owed, total paid, remaining balance, and all unsettled entries.
   *
   * @param clubId - The club to get balance for
   * @returns AR balance summary
   */
  async getBalance(clubId: string): Promise<ArBalance> {
    const unsettledEntries = await this.repo.findUnsettledByClub(clubId);

    let totalOwedAfn = toDecimal(0);
    let totalPaidAfn = toDecimal(0);
    let remainingAfn = toDecimal(0);

    for (const entry of unsettledEntries) {
      totalOwedAfn = totalOwedAfn.add(entry.totalOwedAfn);
      totalPaidAfn = totalPaidAfn.add(entry.paidAfn);
      remainingAfn = remainingAfn.add(entry.remainingAfn);
    }

    return {
      totalOwedAfn,
      totalPaidAfn,
      remainingAfn,
      unsettledEntries,
    };
  }

  /**
   * Get all AR entries for a club (admin dashboard — full history).
   *
   * @param clubId - The club to get entries for
   * @returns All AR entries (settled and unsettled)
   */
  async getEntries(clubId: string): Promise<ClubArEntry[]> {
    return this.repo.findAllByClub(clubId);
  }

  /**
   * Get all payment records for a club.
   *
   * @param clubId - The club to get payments for
   * @returns All payment records
   */
  async getPayments(clubId: string): Promise<ClubArPayment[]> {
    return this.repo.findPaymentsByClub(clubId);
  }

  /**
   * Find an AR entry by booking ID.
   *
   * @param bookingId - The booking ID
   * @returns The AR entry or null
   */
  async findByBookingId(bookingId: string): Promise<ClubArEntry | null> {
    return this.repo.findByBookingId(bookingId);
  }
}

// Made with Bob