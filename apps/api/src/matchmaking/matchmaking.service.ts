import {
  Injectable,
  Inject,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { MatchRequest } from '../generated/prisma/client.js';
import type { MatchmakingRepo } from './repo/matchmaking.repo.js';
import { MATCHMAKING_REPO } from './repo/matchmaking.repo.js';
import { TeamsService } from '../teams/teams.service.js';
import { FeatureGateService } from '../feature-gate/feature-gate.service.js';
import { assertFound } from '../utils/status.helper.js';

/**
 * MatchmakingService — Business logic for team matchmaking.
 * 
 * Key features:
 * - Send match requests between teams
 * - Accept/reject match requests
 * - Auto-cancel other pending requests when a match is accepted
 * - Set both teams to UNAVAILABLE when match is accepted
 * - Optional matchmaking fee (toggled via platform config)
 * 
 * Business rules:
 * - Only AVAILABLE + ACTIVE teams can send/receive requests
 * - Only target team members can respond to requests
 * - Accepting a request cancels all other pending requests for both teams
 * - Both teams become UNAVAILABLE after accepting a match
 */
@Injectable()
export class MatchmakingService {
  constructor(
    @Inject(MATCHMAKING_REPO)
    private readonly repo: MatchmakingRepo,
    private readonly teamsService: TeamsService,
    private readonly featureGate: FeatureGateService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Get a match request by ID.
   * Used by other services (e.g., ChatService) to validate match requests.
   */
  async getById(id: string): Promise<MatchRequest | null> {
    return this.repo.findById(id);
  }

  /**
   * Send a match request from one team to another.
   *
   * Flow:
   * 1. Verify requesting user is a member of the requesting team
   * 2. Fetch both teams and verify they are AVAILABLE + ACTIVE
   * 3. Check if user can send match request (via FeatureGateService)
   *    - Throws HTTP 402 if fee required and user not subscribed
   * 4. Create the match request with PENDING status
   * 5. Emit match.request.sent event
   */
  async sendRequest(
    requestingTeamId: string,
    userId: string,
    targetTeamId: string,
  ): Promise<MatchRequest> {
    // Verify user is a member of the requesting team
    const isMember = await this.teamsService.isMember(requestingTeamId, userId);
    if (!isMember) {
      throw new ForbiddenException('You are not a member of this team');
    }

    // Fetch both teams
    const requestingTeam = await this.teamsService.getById(requestingTeamId);
    const targetTeam = await this.teamsService.getById(targetTeamId);

    // Verify requesting team is AVAILABLE and ACTIVE
    if (requestingTeam.availability !== 'AVAILABLE') {
      throw new BadRequestException(
        'Your team must be AVAILABLE to send match requests',
      );
    }
    if (requestingTeam.status !== 'ACTIVE') {
      throw new BadRequestException(
        'Your team is blocked and cannot send match requests',
      );
    }

    // Verify target team is AVAILABLE and ACTIVE
    if (targetTeam.availability !== 'AVAILABLE') {
      throw new BadRequestException(
        'Target team is not available for matchmaking',
      );
    }
    if (targetTeam.status !== 'ACTIVE') {
      throw new BadRequestException(
        'Target team is blocked and cannot receive match requests',
      );
    }

    // Check if user can send match request (handles fee + PRO subscription check)
    await this.featureGate.assertCanSendMatchRequest(userId);

    // Create the match request
    const matchRequest = await this.repo.create(requestingTeamId, targetTeamId);

    // Emit event
    this.eventEmitter.emit('match.request.sent', {
      requestId: matchRequest.id,
      requestingTeamId,
      requestingTeamName: requestingTeam.name,
      targetTeamId,
      targetTeamName: targetTeam.name,
      targetTeamCreatorId: targetTeam.createdBy.id,
    });

    return matchRequest;
  }

  /**
   * Respond to a match request (accept or reject).
   * 
   * Flow for ACCEPT:
   * 1. Verify responding user is a member of the target team
   * 2. Set request status to ACCEPTED
   * 3. Find all other PENDING requests involving either team
   * 4. Cancel those requests and emit events
   * 5. Set both teams to UNAVAILABLE
   * 6. Emit match.request.accepted event (Chat module listens to this)
   * 
   * Flow for REJECT:
   * 1. Verify responding user is a member of the target team
   * 2. Set request status to REJECTED
   * 3. Emit match.request.rejected event
   */
  async respond(
    requestId: string,
    userId: string,
    accept: boolean,
  ): Promise<MatchRequest> {
    // Fetch the match request
    const matchRequest = await this.repo.findById(requestId);
    assertFound(matchRequest, 'Match request', requestId);

    // Verify user is a member of the target team
    const isMember = await this.teamsService.isMember(matchRequest.targetTeamId, userId);
    if (!isMember) {
      throw new ForbiddenException('You are not a member of the target team');
    }

    // Verify request is still PENDING
    if (matchRequest.status !== 'PENDING') {
      throw new BadRequestException(
        `Cannot respond to a match request with status ${matchRequest.status}`,
      );
    }

    if (accept) {
      // Accept the match request
      const accepted = await this.repo.setStatus(requestId, 'ACCEPTED');

      // Fetch team details for notifications
      const requestingTeam = await this.teamsService.getById(matchRequest.requestingTeamId);
      const targetTeam = await this.teamsService.getById(matchRequest.targetTeamId);

      // Find all other PENDING requests involving either team
      const pendingRequests = await this.repo.findPendingByTeams([
        matchRequest.requestingTeamId,
        matchRequest.targetTeamId,
      ]);

      // Build cancellation data for batch notification
      const cancelledRequests: Array<{
        requestId: string;
        requestingTeamCreatorId: string;
        targetTeamName: string;
      }> = [];
      
      for (const pending of pendingRequests) {
        if (pending.id !== requestId) {
          await this.repo.setStatus(pending.id, 'CANCELLED');
          
          // Fetch team details for each cancelled request
          const reqTeam = await this.teamsService.getById(pending.requestingTeamId);
          const tgtTeam = await this.teamsService.getById(pending.targetTeamId);
          
          if (reqTeam && tgtTeam) {
            cancelledRequests.push({
              requestId: pending.id,
              requestingTeamCreatorId: reqTeam.createdBy.id,
              targetTeamName: tgtTeam.name,
            });
          }
        }
      }

      // Emit batch cancellation event if there are cancelled requests
      if (cancelledRequests.length > 0) {
        this.eventEmitter.emit('match.requests.cancelled', {
          cancelledRequests,
        });
      }

      // Set both teams to UNAVAILABLE (system operation - no membership check needed)
      await this.teamsService.setAvailabilitySystem(
        matchRequest.requestingTeamId,
        'UNAVAILABLE',
      );
      await this.teamsService.setAvailabilitySystem(
        matchRequest.targetTeamId,
        'UNAVAILABLE',
      );

      // Emit unified response event (Chat module also listens to this)
      this.eventEmitter.emit('match.request.responded', {
        requestId,
        requestingTeamId: matchRequest.requestingTeamId,
        requestingTeamName: requestingTeam.name,
        requestingTeamCreatorId: requestingTeam.createdBy.id,
        targetTeamId: matchRequest.targetTeamId,
        targetTeamName: targetTeam.name,
        response: 'ACCEPTED',
      });

      return accepted;
    } else {
      // Reject the match request
      const rejected = await this.repo.setStatus(requestId, 'REJECTED');

      // Fetch team details for notifications
      const requestingTeam = await this.teamsService.getById(matchRequest.requestingTeamId);
      const targetTeam = await this.teamsService.getById(matchRequest.targetTeamId);

      // Emit unified response event
      this.eventEmitter.emit('match.request.responded', {
        requestId,
        requestingTeamId: matchRequest.requestingTeamId,
        requestingTeamName: requestingTeam.name,
        requestingTeamCreatorId: requestingTeam.createdBy.id,
        targetTeamId: matchRequest.targetTeamId,
        targetTeamName: targetTeam.name,
        response: 'REJECTED',
      });

      return rejected;
    }
  }

  /**
   * Get all match requests for a team (where team is requesting or target).
   */
  async getMyRequests(teamId: string): Promise<MatchRequest[]> {
    return this.repo.findByTeam(teamId);
  }

  /**
   * Get all match requests for teams the user is a member of.
   * Returns both sent and received requests.
   */
  async getRequestsByUser(userId: string): Promise<MatchRequest[]> {
    // Get all teams the user is a member of
    const teams = await this.teamsService.getMyTeams(userId);
    const teamIds = teams.map((t) => t.id);

    // Fetch all match requests for these teams in a single query (fixes N+1)
    if (teamIds.length === 0) {
      return [];
    }

    return this.repo.findByTeams(teamIds);
  }

  /**
   * Get all match requests (admin only).
   */
  async getAllRequests(): Promise<MatchRequest[]> {
    return this.repo.findAll();
  }
}

// Made with Bob