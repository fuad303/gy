import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from '../notifications.service.js';

/**
 * Team event listener.
 *
 * Listens to team-related domain events and triggers notifications.
 * Events handled:
 * - team.invitation.sent
 * - team.invitation.responded (accepted, rejected)
 * - team.blocked
 * - team.unblocked
 */
@Injectable()
export class TeamListener {
  private readonly logger = new Logger(TeamListener.name);

  constructor(private readonly notifications: NotificationsService) {}

  @OnEvent('team.invitation.sent')
  async handleTeamInvitationSent(payload: {
    invitationId: string;
    teamId: string;
    teamName: string;
    invitedUserId: string;
    invitedByUserId: string;
  }) {
    this.logger.log(`Handling team.invitation.sent event: ${payload.invitationId}`);

    // Notify invited player
    await this.notifications.send(
      payload.invitedUserId,
      'TEAM_INVITE_SENT',
      'Team Invitation',
      `You have been invited to join the team "${payload.teamName}".`,
      { invitationId: payload.invitationId, teamId: payload.teamId },
    );
  }

  @OnEvent('team.invitation.responded')
  async handleTeamInvitationResponded(payload: {
    invitationId: string;
    teamId: string;
    teamName: string;
    teamCreatorId: string;
    respondedUserId: string;
    response: 'ACCEPTED' | 'REJECTED';
  }) {
    this.logger.log(`Handling team.invitation.responded event: ${payload.invitationId} -> ${payload.response}`);

    if (payload.response === 'ACCEPTED') {
      // Notify team creator
      await this.notifications.send(
        payload.teamCreatorId,
        'TEAM_INVITE_ACCEPTED',
        'Invitation Accepted',
        `A player has accepted your invitation to join "${payload.teamName}".`,
        { invitationId: payload.invitationId, teamId: payload.teamId },
      );
    } else {
      // Notify team creator
      await this.notifications.send(
        payload.teamCreatorId,
        'TEAM_INVITE_REJECTED',
        'Invitation Rejected',
        `A player has declined your invitation to join "${payload.teamName}".`,
        { invitationId: payload.invitationId, teamId: payload.teamId },
      );
    }
  }

  @OnEvent('team.blocked')
  async handleTeamBlocked(payload: {
    teamId: string;
    teamName: string;
    creatorId: string;
  }) {
    this.logger.log(`Handling team.blocked event: ${payload.teamId}`);

    await this.notifications.send(
      payload.creatorId,
      'TEAM_BLOCKED',
      'Team Blocked',
      `Your team "${payload.teamName}" has been blocked by the platform administrator.`,
      { teamId: payload.teamId },
    );
  }

  @OnEvent('team.unblocked')
  async handleTeamUnblocked(payload: {
    teamId: string;
    teamName: string;
    creatorId: string;
  }) {
    this.logger.log(`Handling team.unblocked event: ${payload.teamId}`);

    await this.notifications.send(
      payload.creatorId,
      'TEAM_UNBLOCKED',
      'Team Unblocked',
      `Your team "${payload.teamName}" has been unblocked and is now active again.`,
      { teamId: payload.teamId },
    );
  }
}

// Made with Bob