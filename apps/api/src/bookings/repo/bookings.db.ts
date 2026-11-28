import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { PaymentStatus, BookingApprovalStatus } from '../../generated/prisma/client.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import type {
  IBookingsRepo,
  CreateBookingData,
  BookingFilters,
  BookingWithRelations,
} from './bookings.repo.js';

/**
 * Bookings repository Prisma implementation.
 * 
 * Architecture (AGENTS.md Rule 2):
 * - Contains ONLY Prisma calls wrapped in handlePrismaError
 * - No business logic, no if/else decisions
 * - No calculations or validations
 * - Transactions are allowed for atomicity
 */
@Injectable()
export class BookingsDb implements IBookingsRepo {
  constructor(private readonly db: DbService) {}

  async create(data: CreateBookingData): Promise<BookingWithRelations> {
    try {
      // Calculate platform cut and club amount
      // platformCutAfn = user fee (platform's revenue from this booking)
      // clubAmountAfn = totalAfn - platformCutAfn (what club receives)
      const platformCutAfn = data.feeSnapshot.userFeeAfn;
      const clubAmountAfn = data.totalAfn.minus(platformCutAfn);

      const result = await this.db.booking.create({
        data: {
          slotId: data.slotId,
          playerId: data.playerId,
          paymentMethod: data.paymentMethod,
          paymentStatus: 'PENDING',
          approvalStatus: data.approvalStatus ?? 'NOT_REQUIRED',
          totalAfn: data.totalAfn,
          platformCutAfn,
          clubAmountAfn,
          // Fee snapshots
          clubCutType: data.feeSnapshot.clubCutType as any,
          clubCutValue: data.feeSnapshot.clubCutValue,
          clubCutAfn: data.feeSnapshot.clubCutAfn,
          userFeeType: data.feeSnapshot.userFeeType as any,
          userFeeValue: data.feeSnapshot.userFeeValue,
          userFeeAfn: data.feeSnapshot.userFeeAfn,
          // Deposit info
          isDepositPayment: data.feeSnapshot.isDepositPayment,
          depositPercent: data.feeSnapshot.depositPercent,
          amountPaidOnline: data.feeSnapshot.amountPaidOnline,
          // Gateway info
          gatewayName: data.gatewayName,
          gatewayTransactionId: data.gatewayTransactionId,
        },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });
      return result as BookingWithRelations;
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Booking',
        onConflict: 'A booking already exists for this slot',
      });
    }
  }

  async findById(id: string): Promise<BookingWithRelations | null> {
    try {
      return await this.db.booking.findUnique({
        where: { id },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
          inPersonConfirmedBy: true,
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Booking' });
    }
  }

  async findByPlayer(playerId: string): Promise<BookingWithRelations[]> {
    try {
      return await this.db.booking.findMany({
        where: { playerId },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
          inPersonConfirmedBy: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Booking' });
    }
  }

  async findByClub(clubId: string): Promise<BookingWithRelations[]> {
    try {
      return await this.db.booking.findMany({
        where: {
          slot: {
            clubId,
          },
        },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
          inPersonConfirmedBy: true,
        },
        orderBy: {
          slot: {
            startUtc: 'desc',
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Booking' });
    }
  }

  async findAll(where: Prisma.BookingWhereInput): Promise<BookingWithRelations[]> {
    try {
      return await this.db.booking.findMany({
        where,
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
          inPersonConfirmedBy: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Booking' });
    }
  }

  async findByGatewayTransactionId(transactionId: string): Promise<BookingWithRelations | null> {
    try {
      return await this.db.booking.findUnique({
        where: { gatewayTransactionId: transactionId },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
          inPersonConfirmedBy: true,
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Booking' });
    }
  }

  async setPaymentStatus(
    id: string,
    status: PaymentStatus,
    extra?: {
      gatewayName?: string;
      gatewayTransactionId?: string;
    },
  ): Promise<BookingWithRelations> {
    try {
      return await this.db.booking.update({
        where: { id },
        data: {
          paymentStatus: status,
          ...(extra?.gatewayName && { gatewayName: extra.gatewayName }),
          ...(extra?.gatewayTransactionId && {
            gatewayTransactionId: extra.gatewayTransactionId,
          }),
        },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
          inPersonConfirmedBy: true,
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Booking',
        onNotFound: `Booking with ID ${id} not found`,
      });
    }
  }

  async confirmInPerson(id: string, confirmedById: string): Promise<BookingWithRelations> {
    try {
      return await this.db.booking.update({
        where: { id },
        data: {
          paymentStatus: 'PAID',
          inPersonConfirmedById: confirmedById,
          inPersonConfirmedAt: new Date(), // UTC timestamp
        },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
          inPersonConfirmedBy: true,
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Booking',
        onNotFound: `Booking with ID ${id} not found`,
      });
    }
  }

  async cancel(id: string): Promise<BookingWithRelations> {
    try {
      return await this.db.booking.update({
        where: { id },
        data: {
          paymentStatus: 'CANCELLED',
          cancelledAt: new Date(), // UTC timestamp
        },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Booking',
        onNotFound: `Booking with ID ${id} not found`,
      });
    }
  }

  async findFutureConfirmedByPlayer(playerId: string): Promise<BookingWithRelations[]> {
    try {
      return await this.db.booking.findMany({
        where: {
          playerId,
          paymentStatus: 'PAID',
          slot: {
            startUtc: {
              gt: new Date(), // UTC comparison
            },
          },
        },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
          inPersonConfirmedBy: true,
        },
        orderBy: {
          slot: {
            startUtc: 'asc',
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Booking' });
    }
  }

  async findExpiredInPerson(expiredBefore: Date): Promise<BookingWithRelations[]> {
    try {
      return await this.db.booking.findMany({
        where: {
          paymentMethod: 'IN_PERSON',
          paymentStatus: 'PENDING',
          createdAt: {
            lt: expiredBefore, // UTC comparison
          },
        },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
          inPersonConfirmedBy: true,
        },
        orderBy: {
          createdAt: 'asc', // Oldest first
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Booking' });
    }
  }

  async setApprovalStatus(
    id: string,
    approvalStatus: BookingApprovalStatus,
  ): Promise<BookingWithRelations> {
    try {
      return await this.db.booking.update({
        where: { id },
        data: { approvalStatus },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Booking',
        onNotFound: 'Booking not found',
      });
    }
  }

  async findPendingApprovalByClub(clubId: string): Promise<BookingWithRelations[]> {
    try {
      return await this.db.booking.findMany({
        where: {
          approvalStatus: 'PENDING_APPROVAL',
          slot: { clubId },
        },
        include: {
          slot: {
            include: {
              club: true,
            },
          },
          player: true,
        },
        orderBy: { createdAt: 'asc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Booking' });
    }
  }
}

// Made with Bob