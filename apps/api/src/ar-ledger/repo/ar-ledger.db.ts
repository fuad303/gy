import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { ClubArEntry, ClubArPayment } from '../../generated/prisma/client.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import type {
  IArLedgerRepo,
  CreateArEntryData,
  RecordPaymentData,
} from './ar-ledger.repo.js';

/**
 * AR Ledger repository Prisma implementation.
 *
 * Architecture (AGENTS.md Rule 2):
 * - Contains ONLY Prisma calls wrapped in handlePrismaError
 * - No business logic, no if/else decisions
 * - No calculations or validations
 * - Transactions are allowed for atomicity
 */
@Injectable()
export class ArLedgerDb implements IArLedgerRepo {
  constructor(private readonly db: DbService) {}

  async createEntry(data: CreateArEntryData): Promise<ClubArEntry> {
    try {
      const totalOwedAfn = data.clubCutAfn.add(data.userFeeAfn);
      const remainingAfn = totalOwedAfn; // starts unpaid

      return await this.db.clubArEntry.create({
        data: {
          clubId: data.clubId,
          bookingId: data.bookingId,
          clubCutAfn: data.clubCutAfn,
          userFeeAfn: data.userFeeAfn,
          totalOwedAfn,
          paidAfn: new Prisma.Decimal(0),
          remainingAfn,
        },
        include: {
          club: true,
          booking: {
            include: {
              slot: {
                include: {
                  club: true,
                },
              },
              player: true,
            },
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'ClubArEntry',
        onConflict: 'An AR entry already exists for this booking',
      });
    }
  }

  async findByBookingId(bookingId: string): Promise<ClubArEntry | null> {
    try {
      return await this.db.clubArEntry.findUnique({
        where: { bookingId },
        include: {
          club: true,
          booking: {
            include: {
              slot: {
                include: {
                  club: true,
                },
              },
              player: true,
            },
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubArEntry' });
    }
  }

  async findUnsettledByClub(clubId: string): Promise<ClubArEntry[]> {
    try {
      return await this.db.clubArEntry.findMany({
        where: {
          clubId,
          settledAt: null,
        },
        include: {
          club: true,
          booking: {
            include: {
              slot: {
                include: {
                  club: true,
                },
              },
              player: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' }, // oldest first for payment allocation
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubArEntry' });
    }
  }

  async findAllByClub(clubId: string): Promise<ClubArEntry[]> {
    try {
      return await this.db.clubArEntry.findMany({
        where: { clubId },
        include: {
          club: true,
          booking: {
            include: {
              slot: {
                include: {
                  club: true,
                },
              },
              player: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' }, // newest first for display
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubArEntry' });
    }
  }

  async updatePayment(
    entryId: string,
    newPaidAfn: Prisma.Decimal,
    newRemainingAfn: Prisma.Decimal,
  ): Promise<ClubArEntry> {
    try {
      const isSettled = newRemainingAfn.lte(0);

      return await this.db.clubArEntry.update({
        where: { id: entryId },
        data: {
          paidAfn: newPaidAfn,
          remainingAfn: newRemainingAfn,
          ...(isSettled && { settledAt: new Date() }), // UTC timestamp
        },
        include: {
          club: true,
          booking: {
            include: {
              slot: {
                include: {
                  club: true,
                },
              },
              player: true,
            },
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'ClubArEntry',
        onNotFound: `AR entry with ID ${entryId} not found`,
      });
    }
  }

  async createPayment(data: RecordPaymentData): Promise<ClubArPayment> {
    try {
      return await this.db.clubArPayment.create({
        data: {
          clubId: data.clubId,
          amountAfn: data.amountAfn,
          recordedById: data.recordedById,
          note: data.note,
        },
        include: {
          club: true,
          recordedBy: true,
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubArPayment' });
    }
  }

  async findPaymentsByClub(clubId: string): Promise<ClubArPayment[]> {
    try {
      return await this.db.clubArPayment.findMany({
        where: { clubId },
        include: {
          club: true,
          recordedBy: true,
        },
        orderBy: { createdAt: 'desc' }, // newest first
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubArPayment' });
    }
  }

  async recordPaymentTransaction(
    data: RecordPaymentData,
    entriesToUpdate: Array<{
      entryId: string;
      newPaidAfn: Prisma.Decimal;
      newRemainingAfn: Prisma.Decimal;
    }>,
  ): Promise<{ payment: ClubArPayment; updatedEntries: ClubArEntry[] }> {
    try {
      return await this.db.$transaction(async (tx) => {
        // 1. Create the payment record
        const payment = await tx.clubArPayment.create({
          data: {
            clubId: data.clubId,
            amountAfn: data.amountAfn,
            recordedById: data.recordedById,
            note: data.note,
          },
          include: {
            club: true,
            recordedBy: true,
          },
        });

        // 2. Update all affected AR entries
        const updatedEntries: ClubArEntry[] = [];
        for (const update of entriesToUpdate) {
          const isSettled = update.newRemainingAfn.lte(0);

          const entry = await tx.clubArEntry.update({
            where: { id: update.entryId },
            data: {
              paidAfn: update.newPaidAfn,
              remainingAfn: update.newRemainingAfn,
              ...(isSettled && { settledAt: new Date() }), // UTC timestamp
            },
            include: {
              club: true,
              booking: {
                include: {
                  slot: {
                    include: {
                      club: true,
                    },
                  },
                  player: true,
                },
              },
            },
          });
          updatedEntries.push(entry);
        }

        return { payment, updatedEntries };
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubArPayment' });
    }
  }
}

// Made with Bob