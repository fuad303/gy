import {
  Injectable,
  Inject,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '../generated/prisma/client.js';
import type { Booking } from '../generated/prisma/client.js';
import type { IBookingsRepo, BookingWithRelations, BookingFeeSnapshot } from './repo/bookings.repo.js';
import { BOOKINGS_REPO } from './repo/bookings.repo.js';
import { SlotsService } from '../slots/slots.service.js';
import { PaymentsService } from '../payments/payments.service.js';
import { ClubsService } from '../clubs/clubs.service.js';
import { FeeCalculatorService } from '../fee-calculator/fee-calculator.service.js';
import { ArLedgerService } from '../ar-ledger/ar-ledger.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { BookingQueryDto } from './dto/booking-query.dto.js';
import { assertFound } from '../utils/status.helper.js';
import { assertOwnership } from '../utils/ownership.helper.js';
import { slotUtcToLabel, toPostgresDate } from '../utils/slot.helper.js';
import { calculateDeposit, toDecimal } from '../utils/money.helper.js';

/**
 * Bookings service.
 * Handles the full booking lifecycle: creation, payment, confirmation, cancellation.
 * 
 * Architecture:
 * - Integrates with SlotsService for slot locking/unlocking
 * - Integrates with PaymentsService for payment initiation and verification
 * - Emits domain events for notifications (Rule 9)
 * - All business logic lives here, repo layer is pure data access
 * 
 * Flow for ONLINE payment:
 * 1. Lock slot (Redis + DB)
 * 2. Calculate split
 * 3. Initiate payment gateway
 * 4. Return checkout URL to client
 * 5. Gateway calls back → verify → mark PAID → mark slot BOOKED
 * 
 * Flow for IN_PERSON payment:
 * 1. Lock slot (Redis + DB)
 * 2. Calculate split
 * 3. Create booking with PENDING status
 * 4. Emit event for club owner notification
 * 5. Club owner confirms → mark PAID → mark slot BOOKED
 */
@Injectable()
export class BookingsService {
  private readonly timezone: string;

  constructor(
    @Inject(BOOKINGS_REPO) private readonly repo: IBookingsRepo,
    private readonly slotsService: SlotsService,
    private readonly paymentsService: PaymentsService,
    private readonly clubsService: ClubsService,
    private readonly feeCalculatorService: FeeCalculatorService,
    private readonly arLedgerService: ArLedgerService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.timezone = this.configService.getOrThrow<string>('PLATFORM_TIMEZONE');
  }

  /**
   * Get expired IN_PERSON bookings for the cron job.
   * Returns bookings where:
   * - paymentMethod = IN_PERSON
   * - paymentStatus = PENDING
   * - createdAt < expiredBefore
   */
  async getExpiredInPersonBookings(expiredBefore: Date): Promise<BookingWithRelations[]> {
    return this.repo.findExpiredInPerson(expiredBefore);
  }

  /**
   * Create a booking with new revenue model.
   *
   * Flow:
   * 1. Calculate fees using FeeCalculatorService (club cut + user fee)
   * 2. Determine if deposit or full payment
   * 3. For ONLINE: initiate payment gateway
   * 4. For IN_PERSON: create booking, emit notification with fee info
   *
   * All fee values are snapshotted on the booking record.
   */
  async createBooking(
    playerId: string,
    dto: CreateBookingDto,
  ): Promise<{ booking: BookingWithRelations; checkoutUrl?: string }> {
    // Validate gateway is provided for ONLINE payment
    if (dto.paymentMethod === 'ONLINE' && !dto.gateway) {
      throw new BadRequestException(
        'Payment gateway is required for online payment',
      );
    }

    // Fetch slot and verify it's available
    const slot = await this.slotsService.getById(dto.slotId);

    if (slot.status !== 'AVAILABLE') {
      throw new BadRequestException(
        `Slot is not available (current status: ${slot.status})`,
      );
    }

    // Verify club is approved
    if (slot.club.status !== 'APPROVED') {
      throw new BadRequestException('Club is not approved for bookings');
    }

    // MANUAL approval mode: create pending approval booking without locking slot
    if (slot.club.bookingApprovalMode === 'MANUAL') {
      const feeSnapshot = await this.buildFeeSnapshot(playerId, slot);

      const booking = await this.repo.create({
        slotId: dto.slotId,
        playerId,
        paymentMethod: dto.paymentMethod,
        totalAfn: slot.priceAfn,
        feeSnapshot,
        approvalStatus: 'PENDING_APPROVAL',
        gatewayName: dto.gateway,
      });

      this.eventEmitter.emit('booking.approval_requested', {
        bookingId: booking.id,
        playerId,
        clubOwnerId: slot.club.ownerId,
        playerName: booking.player?.name ?? 'A player',
        clubName: slot.club.name,
        slotDate: toPostgresDate(slot.startUtc),
        slotTime: slotUtcToLabel(slot.startUtc, this.timezone),
        amount: slot.priceAfn.toString(),
      });

      return { booking };
    }

    // AUTO mode: lock the slot (throws ConflictException if already locked)
    await this.slotsService.lockSlot(dto.slotId);

    try {
      const feeSnapshot = await this.buildFeeSnapshot(playerId, slot);

      if (dto.paymentMethod === 'ONLINE') {
        // For online payment: user pays amountPaidOnline + userFeeAfn
        const totalToCharge = feeSnapshot.amountPaidOnline.plus(feeSnapshot.userFeeAfn);

        // Create booking record first (needed for payment callback)
        const booking = await this.repo.create({
          slotId: dto.slotId,
          playerId,
          paymentMethod: 'ONLINE',
          totalAfn: totalToCharge,
          feeSnapshot,
        });

        // Initiate payment gateway
        const apiBaseUrl =
          this.configService.get<string>('API_BASE_URL') ?? 'http://localhost:3000';
        const callbackUrl = `${apiBaseUrl}/bookings/callback/${dto.gateway}`;

        const { checkoutUrl, transactionId } =
          await this.paymentsService.initiate(
            dto.gateway!,
            totalToCharge,
            booking.id,
            callbackUrl,
          );

        // Update booking with gateway transaction ID
        const updatedBooking = await this.repo.setPaymentStatus(
          booking.id,
          'PENDING',
          {
            gatewayName: dto.gateway,
            gatewayTransactionId: transactionId,
          },
        );

        return { booking: updatedBooking, checkoutUrl };
      } else {
        // IN_PERSON payment
        const booking = await this.repo.create({
          slotId: dto.slotId,
          playerId,
          paymentMethod: 'IN_PERSON',
          totalAfn: slot.priceAfn, // Full slot price (user pays at venue)
          feeSnapshot,
        });

        // Emit event for club owner notification
        // Include user fee info if applicable (non-PRO users)
        this.eventEmitter.emit('booking.pending_payment', {
          bookingId: booking.id,
          playerId,
          clubOwnerId: slot.club.ownerId,
          clubName: slot.club.name,
          slotDate: toPostgresDate(slot.startUtc),
          slotTime: slotUtcToLabel(slot.startUtc, this.timezone),
          userFeeAfn: feeSnapshot.userFeeAfn.toString(),
          userFeeWaived: feeSnapshot.userFeeAfn.isZero(),
        });

        return { booking };
      }
    } catch (error) {
      // Release slot lock on any error (only for AUTO mode)
      await this.slotsService.releaseSlotLock(dto.slotId);
      throw error;
    }
  }

  /**
   * Build fee snapshot for a booking.
   * Calculates club cut, user fee, and deposit info.
   *
   * @private
   */
  private async buildFeeSnapshot(
    playerId: string,
    slot: any,
  ): Promise<BookingFeeSnapshot> {
    // Calculate club cut using FeeCalculatorService
    const clubCut = await this.feeCalculatorService.calculateClubCut(
      slot.club,
      slot.priceAfn,
    );

    // Calculate user fee using FeeCalculatorService (checks PRO subscription)
    const userFee = await this.feeCalculatorService.calculateUserFee(
      playerId,
      slot.priceAfn,
    );

    // Determine if deposit or full payment
    const isDepositPayment = slot.depositPercent.greaterThan(0);
    const amountPaidOnline = isDepositPayment
      ? calculateDeposit(slot.priceAfn, slot.depositPercent)
      : slot.priceAfn;

    return {
      clubCutType: slot.club.cutType,
      clubCutValue: slot.club.cutValue,
      clubCutAfn: clubCut.cutAfn,
      userFeeType: userFee.feeType,
      userFeeValue: userFee.feeValue,
      userFeeAfn: userFee.feeAfn,
      isDepositPayment,
      depositPercent: slot.depositPercent,
      amountPaidOnline,
    };
  }

  /**
   * Approve a booking (MANUAL mode only).
   * Club owner approves a PENDING_APPROVAL booking.
   *
   * Flow:
   * 1. Verify booking is PENDING_APPROVAL
   * 2. Verify club ownership
   * 3. Lock the slot
   * 4. Update approval status to APPROVED
   * 5. For ONLINE: generate checkout URL
   * 6. For IN_PERSON: just notify player
   * 7. Emit notification event
   */
  async approveBooking(
    bookingId: string,
    clubOwnerId: string,
  ): Promise<{ booking: BookingWithRelations; checkoutUrl?: string }> {
    const booking = await this.repo.findById(bookingId);
    assertFound(booking, 'Booking', bookingId);

    // Verify approval status
    if (booking.approvalStatus !== 'PENDING_APPROVAL') {
      throw new BadRequestException(
        `Booking cannot be approved (current status: ${booking.approvalStatus})`,
      );
    }

    // Verify club ownership
    assertOwnership(booking.slot.club.ownerId, clubOwnerId, 'Booking approval');

    // Verify slot is still available
    const slot = await this.slotsService.getById(booking.slotId);
    if (slot.status !== 'AVAILABLE') {
      throw new BadRequestException(
        `Slot is no longer available (current status: ${slot.status})`,
      );
    }

    // Lock the slot now that it's approved
    await this.slotsService.lockSlot(booking.slotId);

    try {
      // Update approval status
      const updatedBooking = await this.repo.setApprovalStatus(
        bookingId,
        'APPROVED',
      );

      // For ONLINE payment: generate checkout URL
      if (booking.paymentMethod === 'ONLINE') {
        const gateway = booking.gatewayName ?? 'hesabpay';
        const apiBaseUrl =
          this.configService.get<string>('API_BASE_URL') ?? 'http://localhost:3000';
        const callbackUrl = `${apiBaseUrl}/bookings/callback/${gateway}`;

        const { checkoutUrl, transactionId } =
          await this.paymentsService.initiate(
            gateway as 'hesabpay' | 'epay',
            booking.totalAfn,
            booking.id,
            callbackUrl,
          );

        // Update booking with gateway transaction ID
        await this.repo.setPaymentStatus(booking.id, 'PENDING', {
          gatewayName: gateway,
          gatewayTransactionId: transactionId,
        });

        // Emit notification event
        this.eventEmitter.emit('booking.approved', {
          bookingId: updatedBooking.id,
          playerId: updatedBooking.playerId,
          clubName: updatedBooking.slot.club.name,
          slotDate: toPostgresDate(updatedBooking.slot.startUtc),
          slotTime: slotUtcToLabel(updatedBooking.slot.startUtc, this.timezone),
          amount: booking.totalAfn.toString(),
          paymentMethod: 'ONLINE',
        });

        return { booking: updatedBooking, checkoutUrl };
      } else {
        // IN_PERSON: just notify player to pay at venue
        this.eventEmitter.emit('booking.approved', {
          bookingId: updatedBooking.id,
          playerId: updatedBooking.playerId,
          clubName: updatedBooking.slot.club.name,
          slotDate: toPostgresDate(updatedBooking.slot.startUtc),
          slotTime: slotUtcToLabel(updatedBooking.slot.startUtc, this.timezone),
          amount: booking.totalAfn.toString(),
          paymentMethod: 'IN_PERSON',
        });

        return { booking: updatedBooking };
      }
    } catch (error) {
      // Release slot lock on any error
      await this.slotsService.releaseSlotLock(booking.slotId);
      throw error;
    }
  }

  /**
   * Reject a booking (MANUAL mode only).
   * Club owner rejects a PENDING_APPROVAL booking.
   *
   * Flow:
   * 1. Verify booking is PENDING_APPROVAL
   * 2. Verify club ownership
   * 3. Update approval status to REJECTED
   * 4. Emit notification event
   * 5. Keep booking record for audit trail
   */
  async rejectBooking(
    bookingId: string,
    clubOwnerId: string,
  ): Promise<BookingWithRelations> {
    const booking = await this.repo.findById(bookingId);
    assertFound(booking, 'Booking', bookingId);

    // Verify approval status
    if (booking.approvalStatus !== 'PENDING_APPROVAL') {
      throw new BadRequestException(
        `Booking cannot be rejected (current status: ${booking.approvalStatus})`,
      );
    }

    // Verify club ownership
    assertOwnership(booking.slot.club.ownerId, clubOwnerId, 'Booking rejection');

    // Update approval status to REJECTED
    const updatedBooking = await this.repo.setApprovalStatus(
      bookingId,
      'REJECTED',
    );

    // Emit notification event
    this.eventEmitter.emit('booking.cancelled', {
      bookingId: updatedBooking.id,
      playerId: updatedBooking.playerId,
      clubOwnerId: updatedBooking.slot.club.ownerId,
      clubName: updatedBooking.slot.club.name,
      slotDate: toPostgresDate(updatedBooking.slot.startUtc),
      slotTime: slotUtcToLabel(updatedBooking.slot.startUtc, this.timezone),
      cancelledBy: 'club_owner',
    });

    return updatedBooking;
  }

  /**
   * Handle payment gateway callback.
   * Called by payment gateway after user completes payment.
   * 
   * @param gateway - Payment gateway name
   * @param transactionId - Gateway transaction ID
   */
  async handlePaymentCallback(
    gateway: string,
    transactionId: string | undefined,
    payload?: unknown,
    bookingIdHint?: string,
  ): Promise<BookingWithRelations> {
    // Some gateways (e.g. HesabPay) only send the transaction id inside the
    // redirect payload — extract it when not provided explicitly.
    const resolvedTransactionId =
      transactionId ?? this.extractTransactionIdFromPayload(payload) ?? '';

    // Verify payment with gateway
    const { success, paidAmountAfn } = await this.paymentsService.verify(
      gateway,
      resolvedTransactionId,
      payload,
    );

    if (!success) {
      throw new BadRequestException('Payment verification failed');
    }

    // Find booking: prefer the booking reference embedded in the gateway
    // redirect URL, fall back to the gateway transaction ID.
    const booking = bookingIdHint
      ? await this.repo.findById(bookingIdHint)
      : await this.repo.findByGatewayTransactionId(resolvedTransactionId);
    if (!booking) {
      throw new NotFoundException(
        `Booking not found for transaction ${resolvedTransactionId}`,
      );
    }

    // Verify amount matches when the gateway reports a settled amount
    if (paidAmountAfn !== null && !paidAmountAfn.equals(booking.totalAfn)) {
      throw new BadRequestException(
        `Payment amount mismatch: expected ${booking.totalAfn}, got ${paidAmountAfn}`,
      );
    }

    // Mark booking as PAID
    const updatedBooking = await this.repo.setPaymentStatus(
      booking.id,
      'PAID',
      {
        gatewayName: gateway,
        gatewayTransactionId: resolvedTransactionId,
      },
    );

    // Mark slot as BOOKED
    await this.slotsService.markBooked(booking.slotId);

    // Emit event for notifications
    this.eventEmitter.emit('payment.received', {
      bookingId: updatedBooking.id,
      clubOwnerId: updatedBooking.slot.club.ownerId,
      amount: updatedBooking.totalAfn.toString(),
      slotDate: toPostgresDate(updatedBooking.slot.startUtc),
      slotTime: slotUtcToLabel(updatedBooking.slot.startUtc, this.timezone),
    });

    return updatedBooking;
  }

  /**
   * Extract a gateway transaction id from a callback payload.
   * Handles both raw JSON strings (URL-encoded redirect `data` param) and
   * already-parsed objects.
   */
  private extractTransactionIdFromPayload(payload: unknown): string | null {
    if (!payload) return null;

    let data: any = payload;
    if (typeof payload === 'string') {
      try {
        data = JSON.parse(payload);
      } catch {
        return null;
      }
    }
    if (typeof data !== 'object' || data === null) return null;

    const inner =
      data.data && typeof data.data === 'object' ? data.data : data;
    return (
      inner.transaction_id ??
      inner.transactionId ??
      inner.transactionID ??
      inner.id ??
      null
    );
  }

  /**
   * Confirm in-person payment.
   * Only the club owner can confirm in-person payments for their club.
   *
   * After confirmation:
   * 1. Mark booking as PAID
   * 2. Mark slot as BOOKED
   * 3. Create AR entry if fees > 0 (club owes platform)
   * 4. Emit notification event
   */
  async confirmInPerson(
    bookingId: string,
    clubOwnerId: string,
  ): Promise<BookingWithRelations> {
    const booking = await this.repo.findById(bookingId);
    assertFound(booking, 'Booking', bookingId);

    // Verify payment method is IN_PERSON
    if (booking.paymentMethod !== 'IN_PERSON') {
      throw new BadRequestException(
        'Only in-person bookings can be confirmed this way',
      );
    }

    // Verify payment status is PENDING
    if (booking.paymentStatus !== 'PENDING') {
      throw new BadRequestException(
        `Booking cannot be confirmed (current status: ${booking.paymentStatus})`,
      );
    }

    // Verify club ownership
    assertOwnership(booking.slot.club.ownerId, clubOwnerId, 'Booking');

    // Confirm payment
    const updatedBooking = await this.repo.confirmInPerson(
      bookingId,
      clubOwnerId,
    );

    // Mark slot as BOOKED
    await this.slotsService.markBooked(booking.slotId);

    // Create AR entry if fees > 0
    // Club owes: club cut + user fee (if user fee was collected)
    const totalOwed = booking.clubCutAfn.plus(booking.userFeeAfn);
    if (totalOwed.greaterThan(0)) {
      await this.arLedgerService.createEntry(
        booking.slot.club.id,
        booking.id,
        booking.clubCutAfn,
        booking.userFeeAfn,
      );
    }

    // Emit event for notifications
    this.eventEmitter.emit('payment.inperson.confirmed', {
      bookingId: updatedBooking.id,
      playerId: updatedBooking.playerId,
      clubOwnerId: updatedBooking.slot.club.ownerId,
      amount: updatedBooking.totalAfn.toString(),
      slotDate: toPostgresDate(updatedBooking.slot.startUtc),
      slotTime: slotUtcToLabel(updatedBooking.slot.startUtc, this.timezone),
      userFeeAfn: booking.userFeeAfn.toString(),
      userFeeWaived: booking.userFeeAfn.isZero(),
    });

    return updatedBooking;
  }

  /**
   * Cancel a booking.
   * Can be cancelled by: player, club owner, or admin.
   */
  async cancelBooking(
    bookingId: string,
    userId: string,
    userRole: string,
  ): Promise<BookingWithRelations> {
    const booking = await this.repo.findById(bookingId);
    assertFound(booking, 'Booking', bookingId);

    // Verify cancellation is allowed
    if (booking.paymentStatus === 'CANCELLED') {
      throw new BadRequestException('Booking is already cancelled');
    }

    if (booking.paymentStatus === 'REFUNDED') {
      throw new BadRequestException('Booking is already refunded');
    }

    // Check authorization
    const isPlayer = booking.playerId === userId;
    const isClubOwner = booking.slot.club.ownerId === userId;
    const isAdmin = userRole === 'ADMIN';

    if (!isPlayer && !isClubOwner && !isAdmin) {
      throw new ForbiddenException(
        'You are not authorized to cancel this booking',
      );
    }

    // Cancel booking
    const updatedBooking = await this.repo.cancel(bookingId);

    // Release slot lock and restore slot to AVAILABLE status
    // Note: Only release lock if booking was not PENDING_APPROVAL
    // PENDING_APPROVAL bookings never locked the slot
    if (booking.approvalStatus !== 'PENDING_APPROVAL') {
      // releaseSlotLock works for both LOCKED and BOOKED slots
      // - If LOCKED: deletes Redis lock + sets DB status to AVAILABLE
      // - If BOOKED: no Redis lock exists, just sets DB status to AVAILABLE
      await this.slotsService.releaseSlotLock(booking.slotId);
    }

    // Emit event for notifications
    const cancelledBy = isPlayer ? 'player' : isClubOwner ? 'club_owner' : 'system';
    this.eventEmitter.emit('booking.cancelled', {
      bookingId: updatedBooking.id,
      playerId: updatedBooking.playerId,
      clubOwnerId: updatedBooking.slot.club.ownerId,
      clubName: updatedBooking.slot.club.name,
      slotDate: toPostgresDate(updatedBooking.slot.startUtc),
      slotTime: slotUtcToLabel(updatedBooking.slot.startUtc, this.timezone),
      cancelledBy,
    });

    return updatedBooking;
  }

  /**
   * Get all bookings for a player.
   */
  async getMyBookings(playerId: string): Promise<BookingWithRelations[]> {
    return this.repo.findByPlayer(playerId);
  }

  /**
   * Get all bookings for a club.
   * Only the club owner can view their club's bookings.
   */
  async getClubBookings(clubId: string, ownerId: string): Promise<BookingWithRelations[]> {
    // Verify club ownership directly (works even if club has no bookings)
    const club = await this.clubsService.getById(clubId);
    assertOwnership(club.ownerId, ownerId, 'Club bookings');

    return this.repo.findByClub(clubId);
  }

  /**
   * Get all bookings with filters (admin only).
   */
  async getAll(filters: BookingQueryDto): Promise<BookingWithRelations[]> {
    // Build where clause in service layer (Rule 2)
    const where: Prisma.BookingWhereInput = {};
    
    if (filters.playerId) {
      where.playerId = filters.playerId;
    }
    
    if (filters.clubId) {
      where.slot = { clubId: filters.clubId };
    }
    
    if (filters.paymentMethod) {
      where.paymentMethod = filters.paymentMethod;
    }
    
    if (filters.paymentStatus) {
      where.paymentStatus = filters.paymentStatus;
    }
    
    if (filters.from || filters.to) {
      const startUtcFilter: Prisma.DateTimeFilter<"Slot"> = {};
      if (filters.from) {
        startUtcFilter.gte = new Date(filters.from);
      }
      if (filters.to) {
        startUtcFilter.lte = new Date(filters.to);
      }
      where.slot = {
        ...(where.slot as Prisma.SlotWhereInput),
        startUtc: startUtcFilter,
      };
    }
    
    return this.repo.findAll(where);
  }

  /**
   * Get a single booking by ID.
   * Authorization: player who made the booking, club owner, or admin.
   */
  async getById(id: string, userId: string, userRole: string): Promise<BookingWithRelations> {
    const booking = await this.repo.findById(id);
    assertFound(booking, 'Booking', id);

    // Check authorization
    const isPlayer = booking.playerId === userId;
    const isClubOwner = booking.slot.club.ownerId === userId;
    const isAdmin = userRole === 'ADMIN';

    if (!isPlayer && !isClubOwner && !isAdmin) {
      throw new ForbiddenException(
        'You are not authorized to view this booking',
      );
    }

    return booking;
  }
}

// Made with Bob