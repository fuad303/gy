import {
  Injectable,
  Inject,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Team } from '../generated/prisma/client.js';
import type { TeamsRepo, TeamWithRelations } from './repo/teams.repo.js';
import { TEAMS_REPO } from './repo/teams.repo.js';
import type { CreateTeamDto } from './dto/create-team.dto.js';
import type { UpdateTeamDto } from './dto/update-team.dto.js';
import { FeatureGateService } from '../feature-gate/feature-gate.service.js';
import { CitiesService } from '../cities/cities.service.js';
import type { IStorageService } from '../storage/storage.interface.js';
import { STORAGE_SERVICE } from '../storage/storage.interface.js';
import { assertFound } from '../utils/status.helper.js';
import { assertValidImageFile } from '../utils/image.helper.js';

/**
 * TeamsService — Business logic for team management.
 * 
 * Key features:
 * - Team creation with optional fee (toggled via platform config)
 * - Multi-team membership (users can belong to multiple teams)
 * - Team invitations with accept/reject flow
 * - Image uploads (max 3 per team)
 * - Availability toggle for matchmaking
 * - Admin block/unblock operations
 * 
 * Business rules:
 * - Max 10 accepted members per team
 * - Creator is automatically added as first member
 * - Any accepted member can invite others
 * - Team must be ACTIVE to change availability
 * - Blocked teams are hidden from all listings
 */
@Injectable()
export class TeamsService {
  private readonly MAX_TEAM_SIZE = 10;
  private readonly MAX_IMAGES = 3;
  private readonly MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB

  constructor(
    @Inject(TEAMS_REPO) private readonly repo: TeamsRepo,
    private readonly featureGate: FeatureGateService,
    private readonly citiesService: CitiesService,
    @Inject(STORAGE_SERVICE) private readonly storage: IStorageService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Create a new team.
   *
   * Flow:
   * 1. Check if user can create team (via FeatureGateService)
   *    - Throws HTTP 402 if fee required and user not subscribed
   * 2. Validate city exists
   * 3. Create team
   * 4. Add creator as first member (ACCEPTED status)
   * 5. Emit team.created event
   */
  async createTeam(
    userId: string,
    dto: CreateTeamDto,
  ): Promise<TeamWithRelations> {
    // Check if user can create team (handles fee + PRO subscription check)
    await this.featureGate.assertCanCreateTeam(userId);

    // Validate city exists and is active
    await this.citiesService.assertCityActive(dto.cityId);

    // Create team
    const team = await this.repo.create(userId, dto);

    // Add creator as first member (ACCEPTED)
    await this.repo.addMember(team.id, userId);
    await this.repo.updateMemberStatus(team.id, userId, 'ACCEPTED', new Date());

    // Emit event
    this.eventEmitter.emit('team.created', { teamId: team.id, creatorId: userId });

    // Return team with relations
    const teamWithRelations = await this.repo.findById(team.id);
    assertFound(teamWithRelations, 'Team', team.id);
    return teamWithRelations;
  }

  /**
   * Get a team by ID.
   * Public endpoint - no auth required.
   */
  async getById(id: string): Promise<TeamWithRelations> {
    const team = await this.repo.findById(id);
    assertFound(team, 'Team', id);
    return team;
  }

  /**
   * Get all teams where the user is a member.
   */
  async getMyTeams(userId: string): Promise<TeamWithRelations[]> {
    return this.repo.findByMemberId(userId);
  }

  /**
   * Get available teams for matchmaking (excluding the user's team).
   * Only returns ACTIVE teams with AVAILABLE availability.
   */
  async getAvailableTeams(excludeTeamId?: string): Promise<TeamWithRelations[]> {
    return this.repo.findAvailableExcluding(excludeTeamId);
  }

  /**
   * Update team information.
   * Only team members can update.
   */
  async updateTeam(
    teamId: string,
    userId: string,
    dto: UpdateTeamDto,
  ): Promise<Team> {
    // Verify user is a member
    await this.assertIsMember(teamId, userId);

    return this.repo.update(teamId, dto);
  }

  /**
   * Upload images for a team.
   * 
   * Rules:
   * - Only team members can upload
   * - Max 3 images total per team
   * - Each image max 5 MB
   */
  async uploadImages(
    teamId: string,
    userId: string,
    files: Express.Multer.File[],
  ): Promise<Team> {
    // Verify user is a member
    await this.assertIsMember(teamId, userId);

    // Fetch team to check current image count
    const team = await this.repo.findById(teamId);
    assertFound(team, 'Team', teamId);

    // Check total image count
    const totalImages = team.images.length + files.length;
    if (totalImages > this.MAX_IMAGES) {
      throw new BadRequestException(
        `Team can have maximum ${this.MAX_IMAGES} images. Current: ${team.images.length}, Uploading: ${files.length}`,
      );
    }

    // Validate each file
    for (const file of files) {
      assertValidImageFile(file, this.MAX_IMAGE_SIZE);
    }

    // Upload files to storage
    const urls: string[] = [];
    for (const file of files) {
      const url = await this.storage.upload(file, 'teams');
      urls.push(url);
    }

    // Add URLs to team
    return this.repo.addImages(teamId, urls);
  }

  /**
   * Invite a player to the team.
   * 
   * Rules:
   * - Inviter must be a member
   * - Target user must not already be a member
   * - Team must have < 10 accepted members
   * - Creates membership with PENDING status
   */
  async invitePlayer(
    teamId: string,
    inviterId: string,
    targetUserId: string,
  ): Promise<void> {
    // Verify inviter is a member
    await this.assertIsMember(teamId, inviterId);

    // Check team size and existing membership in one query
    const members = await this.repo.findMembers(teamId);
    
    // Check if target user already has an ACCEPTED or PENDING invitation
    // REJECTED users can be re-invited (they'll get a new PENDING invitation)
    const existingMembership = members.find((m) => m.userId === targetUserId);
    if (existingMembership && (existingMembership.status === 'ACCEPTED' || existingMembership.status === 'PENDING')) {
      throw new ConflictException(
        existingMembership.status === 'ACCEPTED'
          ? 'User is already a member of this team'
          : 'User already has a pending invitation to this team'
      );
    }

    // Check team size (only count ACCEPTED members)
    const acceptedCount = members.filter((m) => m.status === 'ACCEPTED').length;
    if (acceptedCount >= this.MAX_TEAM_SIZE) {
      throw new BadRequestException(
        `Team is full (maximum ${this.MAX_TEAM_SIZE} members)`,
      );
    }

    // Add member with PENDING status (or update if REJECTED)
    if (existingMembership && existingMembership.status === 'REJECTED') {
      // Re-invite: update existing REJECTED membership to PENDING
      await this.repo.updateMemberStatus(teamId, targetUserId, 'PENDING');
    } else {
      // New invite: create new membership with PENDING status
      await this.repo.addMember(teamId, targetUserId);
    }

    // Fetch team for notification
    const team = await this.repo.findById(teamId);
    assertFound(team, 'Team', teamId);
    
    // Emit event
    this.eventEmitter.emit('team.invitation.sent', {
      invitationId: `${teamId}:${targetUserId}`, // Composite ID for invitation
      teamId,
      teamName: team.name,
      invitedUserId: targetUserId,
      invitedByUserId: inviterId,
    });
  }

  /**
   * Respond to a team invitation.
   * 
   * Rules:
   * - User must have a PENDING membership
   * - If accept: check team size < 10, set status to ACCEPTED, set joinedAt
   * - If reject: set status to REJECTED
   */
  async respondToInvite(
    teamId: string,
    userId: string,
    accept: boolean,
  ): Promise<void> {
    // Find membership
    const membership = await this.repo.findMembership(teamId, userId);
    assertFound(membership, 'Team membership', `${teamId}:${userId}`);

    // Verify status is PENDING
    if (membership.status !== 'PENDING') {
      throw new BadRequestException(
        `Cannot respond to invite with status ${membership.status}`,
      );
    }

    if (accept) {
      // Check team size
      const members = await this.repo.findMembers(teamId);
      const acceptedCount = members.filter((m) => m.status === 'ACCEPTED').length;
      if (acceptedCount >= this.MAX_TEAM_SIZE) {
        throw new BadRequestException(
          `Team is full (maximum ${this.MAX_TEAM_SIZE} members)`,
        );
      }

      // Accept invitation
      await this.repo.updateMemberStatus(teamId, userId, 'ACCEPTED', new Date());

      // Fetch team for notification
      const team = await this.repo.findById(teamId);
      assertFound(team, 'Team', teamId);

      // Emit unified response event
      this.eventEmitter.emit('team.invitation.responded', {
        invitationId: `${teamId}:${userId}`,
        teamId,
        teamName: team.name,
        teamCreatorId: team.createdBy.id,
        respondedUserId: userId,
        response: 'ACCEPTED',
      });
    } else {
      // Reject invitation
      await this.repo.updateMemberStatus(teamId, userId, 'REJECTED');

      // Fetch team for notification
      const team = await this.repo.findById(teamId);
      assertFound(team, 'Team', teamId);

      // Emit unified response event
      this.eventEmitter.emit('team.invitation.responded', {
        invitationId: `${teamId}:${userId}`,
        teamId,
        teamName: team.name,
        teamCreatorId: team.createdBy.id,
        respondedUserId: userId,
        response: 'REJECTED',
      });
    }
  }

  /**
   * Set team availability for matchmaking.
   *
   * Rules:
   * - User must be a member
   * - Team must be ACTIVE (not BLOCKED)
   */
  async setAvailability(
    teamId: string,
    userId: string,
    availability: 'AVAILABLE' | 'UNAVAILABLE',
  ): Promise<Team> {
    // Verify user is a member
    await this.assertIsMember(teamId, userId);

    // Delegate to internal implementation
    return this._setAvailabilityInternal(teamId, availability);
  }

  /**
   * Set team availability for matchmaking (system operation).
   *
   * Used by system operations (e.g., matchmaking accept) that need to change
   * team availability without membership checks.
   *
   * Rules:
   * - Team must be ACTIVE (not BLOCKED)
   */
  async setAvailabilitySystem(
    teamId: string,
    availability: 'AVAILABLE' | 'UNAVAILABLE',
  ): Promise<Team> {
    // No membership check - this is a system operation
    return this._setAvailabilityInternal(teamId, availability);
  }

  /**
   * Internal shared implementation for setting team availability.
   *
   * Rules:
   * - Team must be ACTIVE (not BLOCKED)
   */
  private async _setAvailabilityInternal(
    teamId: string,
    availability: 'AVAILABLE' | 'UNAVAILABLE',
  ): Promise<Team> {
    // Verify team is ACTIVE
    const team = await this.repo.findById(teamId);
    assertFound(team, 'Team', teamId);

    if (team.status !== 'ACTIVE') {
      throw new ForbiddenException('Cannot change availability of blocked team');
    }

    return this.repo.setAvailability(teamId, availability);
  }

  /**
   * Get all teams (admin only).
   */
  async getAll(): Promise<TeamWithRelations[]> {
    return this.repo.findAll();
  }

  /**
   * Block a team (admin only).
   * Sets status to BLOCKED.
   */
  async blockTeam(id: string): Promise<Team> {
    // Fetch team to check current status
    const team = await this.repo.findById(id);
    assertFound(team, 'Team', id);

    // Check if already blocked
    if (team.status === 'BLOCKED') {
      throw new BadRequestException('Team is already blocked');
    }

    const blockedTeam = await this.repo.setStatus(id, 'BLOCKED');

    // Emit event
    this.eventEmitter.emit('team.blocked', {
      teamId: id,
      teamName: team.name,
      creatorId: team.createdBy.id,
    });

    return blockedTeam;
  }

  /**
   * Unblock a team (admin only).
   * Sets status to ACTIVE and availability to UNAVAILABLE.
   */
  async unblockTeam(id: string): Promise<Team> {
    // Set status to ACTIVE
    const team = await this.repo.setStatus(id, 'ACTIVE');

    // Set availability to UNAVAILABLE (team must manually enable)
    await this.repo.setAvailability(id, 'UNAVAILABLE');

    // Fetch updated team for notification
    const updatedTeam = await this.repo.findById(id);
    assertFound(updatedTeam, 'Team', id);

    // Emit event
    this.eventEmitter.emit('team.unblocked', {
      teamId: id,
      teamName: updatedTeam.name,
      creatorId: updatedTeam.createdBy.id,
    });

    return team;
  }

  // ── Public Helpers ────────────────────────────────────────────────────────

  /**
   * Check if a user is a member of a team.
   * Used by other services (e.g., MatchmakingService) for authorization checks.
   */
  async isMember(teamId: string, userId: string): Promise<boolean> {
    return this.repo.isMember(teamId, userId);
  }

  // ── Private Helpers ────────────────────────────────────────────────────────

  /**
   * Assert that a user is a member of a team.
   * Throws ForbiddenException if not.
   */
  private async assertIsMember(teamId: string, userId: string): Promise<void> {
    const isMember = await this.repo.isMember(teamId, userId);
    if (!isMember) {
      throw new ForbiddenException('You are not a member of this team');
    }
  }
}

// Made with Bob