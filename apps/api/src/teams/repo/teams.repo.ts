import type { Team, TeamMember } from '../../generated/prisma/client.js';
import type { CreateTeamDto } from '../dto/create-team.dto.js';
import type { UpdateTeamDto } from '../dto/update-team.dto.js';

/**
 * TeamWithRelations — Team with all relations loaded.
 */
export type TeamWithRelations = Team & {
  createdBy: {
    id: string;
    name: string;
    email: string;
  };
  city: {
    id: string;
    nameFa: string;
    namePs: string;
  };
  members: (TeamMember & {
    user: {
      id: string;
      name: string;
      email: string;
      image: string | null;
    };
  })[];
};

/**
 * TeamMemberWithUser — TeamMember with user relation loaded.
 */
export type TeamMemberWithUser = TeamMember & {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
};

/**
 * TeamsRepo — Repository interface for Team operations.
 * 
 * Handles both Team and TeamMember operations since they're tightly coupled.
 * All methods return promises and throw on errors (handled by DB implementation).
 */
export interface TeamsRepo {
  /**
   * Create a new team.
   * Does NOT automatically add the creator as a member — service layer handles that.
   */
  create(createdById: string, dto: CreateTeamDto): Promise<Team>;

  /**
   * Find a team by ID with all relations.
   * Returns null if not found.
   */
  findById(id: string): Promise<TeamWithRelations | null>;

  /**
   * Find all teams where the user is a member (any status).
   * Returns teams with full relations.
   */
  findByMemberId(userId: string): Promise<TeamWithRelations[]>;

  /**
   * Find all ACTIVE teams with AVAILABLE availability, excluding a specific team.
   * Used for matchmaking — shows teams available for match requests.
   * If excludeTeamId is undefined, returns all available teams.
   */
  findAvailableExcluding(excludeTeamId?: string): Promise<TeamWithRelations[]>;

  /**
   * Update a team's basic info (name).
   */
  update(id: string, dto: UpdateTeamDto): Promise<Team>;

  /**
   * Add image URLs to a team's images array.
   * Appends to existing images (max 3 total enforced by service).
   */
  addImages(id: string, urls: string[]): Promise<Team>;

  /**
   * Set a team's availability (AVAILABLE | UNAVAILABLE).
   */
  setAvailability(id: string, availability: 'AVAILABLE' | 'UNAVAILABLE'): Promise<Team>;

  /**
   * Set a team's status (ACTIVE | BLOCKED).
   */
  setStatus(id: string, status: 'ACTIVE' | 'BLOCKED'): Promise<Team>;

  /**
   * Find all teams (admin only).
   * Returns teams with full relations.
   */
  findAll(): Promise<TeamWithRelations[]>;

  // ── Team Membership Methods ────────────────────────────────────────────────

  /**
   * Add a member to a team with PENDING status.
   * Throws ConflictException if user is already a member.
   */
  addMember(teamId: string, userId: string): Promise<TeamMember>;

  /**
   * Update a member's status (PENDING → ACCEPTED | REJECTED).
   * If status is ACCEPTED, also sets joinedAt to the provided date.
   */
  updateMemberStatus(
    teamId: string,
    userId: string,
    status: 'PENDING' | 'ACCEPTED' | 'REJECTED',
    joinedAt?: Date,
  ): Promise<TeamMember>;

  /**
   * Find all members of a team with user relations.
   */
  findMembers(teamId: string): Promise<TeamMemberWithUser[]>;

  /**
   * Find a specific membership record.
   * Returns null if not found.
   */
  findMembership(teamId: string, userId: string): Promise<TeamMember | null>;

  /**
   * Check if a user is a member of a team (any status).
   */
  isMember(teamId: string, userId: string): Promise<boolean>;

  /**
   * Remove a member from a team (hard delete).
   * Used when a member leaves or is kicked.
   */
  removeMember(teamId: string, userId: string): Promise<void>;
}

export const TEAMS_REPO = Symbol('TEAMS_REPO');

// Made with Bob