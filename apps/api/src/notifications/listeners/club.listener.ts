import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from '../notifications.service.js';

/**
 * Club event listener.
 *
 * Listens to club-related domain events and triggers notifications.
 * Events handled:
 * - club.registration.requested
 * - club.registration.approved
 * - club.registration.rejected
 * - club.status.changed (approved, rejected, blocked, unblocked)
 * - club.unblocked
 * - slot.released
 */
@Injectable()
export class ClubListener {
  private readonly logger = new Logger(ClubListener.name);

  constructor(private readonly notifications: NotificationsService) {}

  @OnEvent('club.registration.requested')
  async handleClubRegistrationRequested(payload: {
    requestId: string;
    ownerId: string;
    clubName: string;
  }) {
    this.logger.log(`Handling club.registration.requested event: ${payload.requestId}`);

    // Notify club owner that request is pending
    await this.notifications.send(
      payload.ownerId,
      'CLUB_REGISTERED',
      'Club Registration Submitted',
      `Your club "${payload.clubName}" has been submitted for approval. You will be notified once reviewed.`,
      { requestId: payload.requestId },
    );
  }

  @OnEvent('club.registration.approved')
  async handleClubRegistrationApproved(payload: {
    requestId: string;
    clubId: string;
    ownerId: string;
    clubName: string;
    adminId: string;
  }) {
    this.logger.log(`Handling club.registration.approved event: ${payload.requestId}`);

    // Notify club owner that registration was approved
    await this.notifications.send(
      payload.ownerId,
      'CLUB_APPROVED',
      'Club Registration Approved',
      `Congratulations! Your club "${payload.clubName}" has been approved and is now live on the platform.`,
      { clubId: payload.clubId, requestId: payload.requestId },
      true, // Send SMS for critical event
    );
  }

  @OnEvent('club.registration.rejected')
  async handleClubRegistrationRejected(payload: {
    requestId: string;
    ownerId: string;
    clubName: string;
    reason?: string;
    adminId: string;
  }) {
    this.logger.log(`Handling club.registration.rejected event: ${payload.requestId}`);

    // Notify club owner that registration was rejected
    await this.notifications.send(
      payload.ownerId,
      'CLUB_REJECTED',
      'Club Registration Rejected',
      `Your club "${payload.clubName}" registration has been rejected. Reason: ${payload.reason || 'Not specified'}`,
      { requestId: payload.requestId, reason: payload.reason },
      true, // Send SMS for critical event
    );
  }

  @OnEvent('club.status.changed')
  async handleClubStatusChanged(payload: {
    clubId: string;
    ownerId: string;
    clubName: string;
    status: 'APPROVED' | 'REJECTED' | 'BLOCKED';
    rejectionReason?: string;
  }) {
    this.logger.log(`Handling club.status.changed event: ${payload.clubId} -> ${payload.status}`);

    switch (payload.status) {
      case 'APPROVED':
        await this.notifications.send(
          payload.ownerId,
          'CLUB_APPROVED',
          'Club Approved',
          `Congratulations! Your club "${payload.clubName}" has been approved and is now live on the platform.`,
          { clubId: payload.clubId },
          true, // Send SMS for critical event
        );
        break;

      case 'REJECTED':
        await this.notifications.send(
          payload.ownerId,
          'CLUB_REJECTED',
          'Club Registration Rejected',
          `Your club "${payload.clubName}" registration has been rejected. Reason: ${payload.rejectionReason || 'Not specified'}`,
          { clubId: payload.clubId, reason: payload.rejectionReason },
          true, // Send SMS for critical event
        );
        break;

      case 'BLOCKED':
        await this.notifications.send(
          payload.ownerId,
          'CLUB_BLOCKED',
          'Club Blocked',
          `Your club "${payload.clubName}" has been blocked by the platform administrator.`,
          { clubId: payload.clubId },
          true, // Send SMS for critical event
        );
        break;
    }
  }

  @OnEvent('club.unblocked')
  async handleClubUnblocked(payload: {
    clubId: string;
    ownerId: string;
    clubName: string;
  }) {
    this.logger.log(`Handling club.unblocked event: ${payload.clubId}`);

    await this.notifications.send(
      payload.ownerId,
      'CLUB_UNBLOCKED',
      'Club Unblocked',
      `Your club "${payload.clubName}" has been unblocked and is now active again.`,
      { clubId: payload.clubId },
    );
  }

  @OnEvent('slot.released')
  async handleSlotReleased(payload: {
    slotId: string;
    clubOwnerId: string;
    clubName: string;
    slotDate: string;
    slotTime: string;
  }) {
    this.logger.log(`Handling slot.released event: ${payload.slotId}`);

    await this.notifications.send(
      payload.clubOwnerId,
      'BOOKING_CONFIRMED', // Reusing type for slot availability
      'Slot Available',
      `The slot at ${payload.clubName} for ${payload.slotDate} at ${payload.slotTime} is now available for booking.`,
      { slotId: payload.slotId },
    );
  }
}

// Made with Bob