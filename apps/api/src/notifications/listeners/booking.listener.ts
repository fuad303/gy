import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from '../notifications.service.js';

/**
 * Booking event listener (Revenue Model v2).
 *
 * Listens to booking-related domain events and triggers notifications.
 * Events handled:
 * - booking.confirmed
 * - booking.pending_payment
 * - booking.cancelled
 * - payment.received
 * - payment.inperson.confirmed
 * - booking.approval_requested (manual approval mode)
 * - booking.approved (manual approval mode)
 * - booking.inperson_fee_notice (in-person bookings with user fee)
 * - ar.payment_received (admin recorded AR payment)
 */
@Injectable()
export class BookingListener {
  private readonly logger = new Logger(BookingListener.name);

  constructor(private readonly notifications: NotificationsService) {}

  @OnEvent('booking.pending_payment')
  async handleBookingPendingPayment(payload: {
    bookingId: string;
    playerId: string;
    clubOwnerId: string;
    clubName: string;
    slotDate: string;
    slotTime: string;
  }) {
    this.logger.log(`Handling booking.pending_payment event: ${payload.bookingId}`);

    // Notify club owner about in-person payment pending
    await this.notifications.send(
      payload.clubOwnerId,
      'BOOKING_INPERSON_PENDING',
      'In-Person Payment Pending',
      `A player has reserved ${payload.slotDate} at ${payload.slotTime}. Awaiting in-person payment confirmation.`,
      { bookingId: payload.bookingId },
    );
  }

  @OnEvent('booking.cancelled')
  async handleBookingCancelled(payload: {
    bookingId: string;
    playerId: string;
    clubOwnerId: string;
    clubName: string;
    slotDate: string;
    slotTime: string;
    cancelledBy: 'player' | 'club_owner' | 'system';
  }) {
    this.logger.log(`Handling booking.cancelled event: ${payload.bookingId}`);

    // Notify player
    await this.notifications.send(
      payload.playerId,
      'BOOKING_CANCELLED',
      'Booking Cancelled',
      `Your booking at ${payload.clubName} for ${payload.slotDate} at ${payload.slotTime} has been cancelled.`,
      { bookingId: payload.bookingId, cancelledBy: payload.cancelledBy },
    );

    // Notify club owner
    await this.notifications.send(
      payload.clubOwnerId,
      'BOOKING_CANCELLED',
      'Booking Cancelled',
      `Booking for ${payload.slotDate} at ${payload.slotTime} has been cancelled.`,
      { bookingId: payload.bookingId, cancelledBy: payload.cancelledBy },
    );
  }

  @OnEvent('payment.received')
  async handlePaymentReceived(payload: {
    bookingId: string;
    clubOwnerId: string;
    amount: string;
    slotDate: string;
    slotTime: string;
  }) {
    this.logger.log(`Handling payment.received event: ${payload.bookingId}`);

    // Notify club owner about online payment
    await this.notifications.send(
      payload.clubOwnerId,
      'BOOKING_CONFIRMED',
      'Payment Received',
      `Payment of ${payload.amount} AFN received for ${payload.slotDate} at ${payload.slotTime}.`,
      { bookingId: payload.bookingId },
    );
  }

  @OnEvent('payment.inperson.confirmed')
  async handleInPersonPaymentConfirmed(payload: {
    bookingId: string;
    playerId: string;
    clubOwnerId: string;
    amount: string;
    slotDate: string;
    slotTime: string;
    userFeeAfn?: string;
    userFeeWaived?: boolean;
  }) {
    this.logger.log(`Handling payment.inperson.confirmed event: ${payload.bookingId}`);

    // Notify player
    await this.notifications.send(
      payload.playerId,
      'BOOKING_INPERSON_CONFIRMED',
      'Payment Confirmed',
      `Your in-person payment of ${payload.amount} AFN has been confirmed.`,
      { bookingId: payload.bookingId },
    );

    // Revenue Model v2: Notify club owner about platform fee to collect (if applicable)
    if (payload.userFeeAfn && !payload.userFeeWaived && parseFloat(payload.userFeeAfn) > 0) {
      await this.notifications.send(
        payload.clubOwnerId,
        'BOOKING_INPERSON_FEE_NOTICE',
        'Platform Fee Notice',
        `Please collect ${payload.userFeeAfn} AFN platform fee from the player at ${payload.slotDate} ${payload.slotTime}.`,
        { bookingId: payload.bookingId, feeAmount: payload.userFeeAfn },
      );
    }
  }

  /**
   * Revenue Model v2: Manual approval mode
   * Club owner receives notification when a booking awaits approval
   */
  @OnEvent('booking.approval_requested')
  async handleBookingApprovalRequested(payload: {
    bookingId: string;
    clubOwnerId: string;
    playerName: string;
    slotDate: string;
    slotTime: string;
    amount: string;
  }) {
    this.logger.log(`Handling booking.approval_requested event: ${payload.bookingId}`);

    await this.notifications.send(
      payload.clubOwnerId,
      'BOOKING_APPROVAL_REQUESTED',
      'Booking Approval Needed',
      `${payload.playerName} requested ${payload.slotDate} at ${payload.slotTime} for ${payload.amount} AFN. Please review.`,
      { bookingId: payload.bookingId },
    );
  }

  /**
   * Revenue Model v2: Manual approval mode
   * Player receives notification when club owner approves their booking
   */
  @OnEvent('booking.approved')
  async handleBookingApproved(payload: {
    bookingId: string;
    playerId: string;
    clubName: string;
    slotDate: string;
    slotTime: string;
    amount: string;
    paymentMethod: 'ONLINE' | 'IN_PERSON';
  }) {
    this.logger.log(`Handling booking.approved event: ${payload.bookingId}`);

    const message = payload.paymentMethod === 'ONLINE'
      ? `Your booking at ${payload.clubName} for ${payload.slotDate} at ${payload.slotTime} has been approved. Please complete payment of ${payload.amount} AFN.`
      : `Your booking at ${payload.clubName} for ${payload.slotDate} at ${payload.slotTime} has been approved. Pay ${payload.amount} AFN at the venue.`;

    await this.notifications.send(
      payload.playerId,
      'BOOKING_APPROVED',
      'Booking Approved',
      message,
      { bookingId: payload.bookingId },
    );
  }

  /**
   * Revenue Model v2: AR payment recorded
   * Club owner receives notification when admin records a payment against their AR balance
   */
  @OnEvent('ar.payment_received')
  async handleArPaymentReceived(payload: {
    clubId: string;
    clubOwnerId: string;
    amountAfn: string;
    remainingBalanceAfn: string;
    recordedByName: string;
  }) {
    this.logger.log(`Handling ar.payment_received event for club: ${payload.clubId}`);

    await this.notifications.send(
      payload.clubOwnerId,
      'AR_PAYMENT_RECEIVED',
      'Payment Recorded',
      `${payload.recordedByName} recorded a payment of ${payload.amountAfn} AFN. Remaining balance: ${payload.remainingBalanceAfn} AFN.`,
      { clubId: payload.clubId, amount: payload.amountAfn },
    );
  }
}

// Made with Bob