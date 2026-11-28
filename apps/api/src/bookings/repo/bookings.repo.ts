import type { Booking, PaymentStatus, BookingApprovalStatus, Prisma, Slot, Club } from '../../generated/prisma/client.js';

/**
 * Bookings repository interface.
 *
 * Architecture:
 * - Service layer calls these methods (never direct Prisma)
 * - DB implementation handles all Prisma operations
 * - All monetary values are Prisma.Decimal (AFN)
 * - No business logic in this interface or its implementation
 *
 * Note: Most methods return Booking with slot and club relations for convenience.
 */

export type BookingWithRelations = Booking & {
  slot: Slot & {
    club: Club;
  };
  player?: {
    id: string;
    name: string;
    email: string;
  };
};

/**
 * Fee snapshot data for a booking.
 * All fee values are captured at booking creation time for historical accuracy.
 */
export interface BookingFeeSnapshot {
  // Club cut snapshot
  clubCutType: string; // 'PERCENTAGE' | 'FLAT'
  clubCutValue: Prisma.Decimal;
  clubCutAfn: Prisma.Decimal;
  
  // User fee snapshot
  userFeeType: string; // 'PERCENTAGE' | 'FLAT'
  userFeeValue: Prisma.Decimal;
  userFeeAfn: Prisma.Decimal;
  // Note: userFeeWaived is NOT stored — derive from userFeeAfn.isZero()
  
  // Deposit info
  isDepositPayment: boolean;
  depositPercent: Prisma.Decimal;
  amountPaidOnline: Prisma.Decimal; // deposit or full amount
}

export interface CreateBookingData {
  slotId: string;
  playerId: string;
  paymentMethod: 'ONLINE' | 'IN_PERSON';
  totalAfn: Prisma.Decimal; // slot price (full or deposit)
  feeSnapshot: BookingFeeSnapshot;
  approvalStatus?: 'PENDING_APPROVAL' | 'NOT_REQUIRED';
  gatewayName?: string;
  gatewayTransactionId?: string;
}

export interface BookingFilters {
  playerId?: string;
  clubId?: string;
  paymentMethod?: 'ONLINE' | 'IN_PERSON';
  paymentStatus?: PaymentStatus;
  from?: Date;
  to?: Date;
}

export interface IBookingsRepo {
  /**
   * Create a new booking.
   * Sets paymentStatus to PENDING by default.
   */
  create(data: CreateBookingData): Promise<BookingWithRelations>;

  /**
   * Find booking by ID.
   * Includes slot and club relations for ownership checks.
   */
  findById(id: string): Promise<BookingWithRelations | null>;

  /**
   * Find all bookings for a player.
   * Ordered by createdAt DESC.
   */
  findByPlayer(playerId: string): Promise<BookingWithRelations[]>;

  /**
   * Find all bookings for a club.
   * Ordered by slot startUtc DESC.
   */
  findByClub(clubId: string): Promise<BookingWithRelations[]>;

  /**
   * Find bookings with filters (admin query).
   * Accepts a pre-built Prisma where clause from the service layer.
   */
  findAll(where: Prisma.BookingWhereInput): Promise<BookingWithRelations[]>;

  /**
   * Find booking by gateway transaction ID.
   * Used in payment callback to locate the booking.
   */
  findByGatewayTransactionId(transactionId: string): Promise<BookingWithRelations | null>;

  /**
   * Update payment status and optionally set gateway details.
   * Used when payment is confirmed or cancelled.
   */
  setPaymentStatus(
    id: string,
    status: PaymentStatus,
    extra?: {
      gatewayName?: string;
      gatewayTransactionId?: string;
    },
  ): Promise<BookingWithRelations>;

  /**
   * Confirm in-person payment.
   * Sets paymentStatus to PAID and records who confirmed it.
   */
  confirmInPerson(id: string, confirmedById: string): Promise<BookingWithRelations>;

  /**
   * Cancel a booking.
   * Sets paymentStatus to CANCELLED and records cancellation time.
   */
  cancel(id: string): Promise<BookingWithRelations>;

  /**
   * Find all future confirmed bookings for a player.
   * Used when blocking a user to check for active bookings.
   * Returns bookings where:
   * - paymentStatus = PAID
   * - slot.startUtc > NOW()
   */
  findFutureConfirmedByPlayer(playerId: string): Promise<BookingWithRelations[]>;

  /**
   * Find expired IN_PERSON bookings.
   * Returns bookings where:
   * - paymentMethod = IN_PERSON
   * - paymentStatus = PENDING
   * - createdAt < expiredBefore
   */
  findExpiredInPerson(expiredBefore: Date): Promise<BookingWithRelations[]>;

  /**
   * Set the approval status of a booking.
   * Used in manual-approve flow.
   */
  setApprovalStatus(
    id: string,
    approvalStatus: BookingApprovalStatus,
  ): Promise<BookingWithRelations>;

  /**
   * Find all bookings awaiting approval for a club.
   * Used in club owner dashboard.
   */
  findPendingApprovalByClub(clubId: string): Promise<BookingWithRelations[]>;
}

export const BOOKINGS_REPO = Symbol('BOOKINGS_REPO');

// Made with Bob
