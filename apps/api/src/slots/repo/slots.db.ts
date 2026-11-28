import { Injectable } from '@nestjs/common';
import type { Slot, SlotStatus } from '../../generated/prisma/client.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import { toDecimal } from '../../utils/money.helper.js';
import type { ISlotsRepo } from './slots.repo.js';

/**
 * Slots repository implementation using Prisma.
 * Contains ONLY Prisma calls wrapped in handlePrismaError.
 * NO business logic, NO validations, NO calculations.
 *
 * All time comparisons use startUtc (UTC DateTime) — no local-time arithmetic.
 */
@Injectable()
export class SlotsDb implements ISlotsRepo {
  constructor(private readonly db: DbService) {}

  async create(
    clubId: string,
    startUtc: Date,
    endUtc: Date,
    priceAfn: string,
    depositPercent: number = 0,
  ): Promise<Slot> {
    try {
      return await this.db.slot.create({
        data: {
          clubId,
          startUtc,
          endUtc,
          priceAfn: toDecimal(priceAfn),
          depositPercent: toDecimal(depositPercent),
          status: 'AVAILABLE',
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Slot',
        onConflict: 'A slot already exists for this club at this time',
      });
    }
  }

  async findByClubAndDateRange(
    clubId: string,
    from: Date,
    to: Date,
  ): Promise<Slot[]> {
    try {
      return await this.db.slot.findMany({
        where: {
          clubId,
          startUtc: {
            gte: from,
            lte: to,
          },
        },
        orderBy: { startUtc: 'asc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Slot' });
    }
  }

  async findById(id: string) {
    try {
      return await this.db.slot.findUnique({
        where: { id },
        include: {
          club: {
            select: {
              id: true,
              ownerId: true,
              status: true,
              name: true,
              cutType: true,
              cutValue: true,
              cutActive: true,
              bookingApprovalMode: true,
            },
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Slot' });
    }
  }

  async setStatus(id: string, status: SlotStatus): Promise<Slot> {
    try {
      return await this.db.slot.update({
        where: { id },
        data: { status },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Slot',
        onNotFound: 'Slot not found',
      });
    }
  }

  async findExpiredBooked(): Promise<(Slot & { club: { ownerId: string; name: string } })[]> {
    try {
      // Slots whose start time has already passed are expired.
      // startUtc is a full UTC timestamp — compare directly against NOW().
      // No timezone arithmetic needed here.
      return await this.db.slot.findMany({
        where: {
          status: 'BOOKED',
          startUtc: {
            lt: new Date(), // new Date() is always UTC-based in Node.js
          },
        },
        include: {
          club: {
            select: { ownerId: true, name: true },
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Slot' });
    }
  }

  async findByIds(ids: string[]): Promise<Slot[]> {
    try {
      return await this.db.slot.findMany({
        where: {
          id: { in: ids },
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Slot' });
    }
  }
}

// Made with Bob
