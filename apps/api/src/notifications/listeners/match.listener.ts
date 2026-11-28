import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from '../notifications.service.js';

/**
 * Match event listener.
 *
 * Listens to matchmaking-related domain events and triggers notifications.
 * Events handled:
 * - match.request.sent
 * - match.request.responded (accepted, rejected)
 */
@Injectable()
export class MatchListener {
  private readonly logger = new Logger(MatchListener.name);

  constructor(private readonly notifications: NotificationsService) {}

  @OnEvent('match.request.sent')
  async handleMatchRequestSent(payload: {
    requestId: string;
    requestingTeamId: string;
    requestingTeamName: string;
    targetTeamId: string;
    targetTeamName: string;
    targetTeamCreatorId: string;
  }) {
    this.logger.log(`Handling match.request.sent event: ${payload.requestId}`);

    // Notify target team creator
    await this.notifications.send(
      payload.targetTeamCreatorId,
      'MATCH_REQUEST_SENT',
      'Match Request Received',
      `Team "${payload.requestingTeamName}" wants to challenge your team "${payload.targetTeamName}" to a match.`,
      { requestId: payload.requestId },
      true, // Send SMS for critical event
    );
  }

  @OnEvent('match.request.responded')
  async handleMatchRequestResponded(payload: {
    requestId: string;
    requestingTeamId: string;
    requestingTeamName: string;
    requestingTeamCreatorId: string;
    targetTeamId: string;
    targetTeamName: string;
    response: 'ACCEPTED' | 'REJECTED';
  }) {
    this.logger.log(`Handling match.request.responded event: ${payload.requestId} -> ${payload.response}`);

    if (payload.response === 'ACCEPTED') {
      // Notify requesting team creator
      await this.notifications.send(
        payload.requestingTeamCreatorId,
        'MATCH_REQUEST_ACCEPTED',
        'Match Request Accepted',
        `Great news! Team "${payload.targetTeamName}" has accepted your match request. A chat room has been created to coordinate the match.`,
        { requestId: payload.requestId },
        true, // Send SMS for critical event
      );
    } else {
      // Notify requesting team creator
      await this.notifications.send(
        payload.requestingTeamCreatorId,
        'MATCH_REQUEST_REJECTED',
        'Match Request Declined',
        `Team "${payload.targetTeamName}" has declined your match request.`,
        { requestId: payload.requestId },
      );
    }
  }

  @OnEvent('match.requests.cancelled')
  async handleMatchRequestsCancelled(payload: {
    cancelledRequests: Array<{
      requestId: string;
      requestingTeamCreatorId: string;
      targetTeamName: string;
    }>;
  }) {
    this.logger.log(`Handling match.requests.cancelled event: ${payload.cancelledRequests.length} requests`);

    // Notify all affected team creators
    for (const request of payload.cancelledRequests) {
      await this.notifications.send(
        request.requestingTeamCreatorId,
        'MATCH_REQUEST_REJECTED',
        'Match Request Cancelled',
        `Your match request to team "${request.targetTeamName}" has been cancelled because they accepted another match.`,
        { requestId: request.requestId },
      );
    }
  }
}

// Made with Bob