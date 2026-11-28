import type { MatchRequest } from '../../generated/prisma/client.js';

/**
 * MatchmakingRepo — Repository interface for MatchRequest operations.
 * 
 * Handles match request creation, status updates, and queries.
 * All methods return promises and throw on errors (handled by DB implementation).
 */
export interface MatchmakingRepo {
  /**
   * Create a new match request from one team to another.
   */
  create(requestingTeamId: string, targetTeamId: string): Promise<MatchRequest>;

  /**
   * Find a match request by ID.
   * Returns null if not found.
   */
  findById(id: string): Promise<MatchRequest | null>;

  /**
   * Find all match requests where the team is either requesting or target.
   * Used to show a team's match request history.
   */
  findByTeam(teamId: string): Promise<MatchRequest[]>;

  /**
   * Find all match requests involving any of the given teams.
   * Used to fetch requests for multiple teams in a single query (avoids N+1).
   */
  findByTeams(teamIds: string[]): Promise<MatchRequest[]>;

  /**
   * Update the status of a match request.
   */
  setStatus(id: string, status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED'): Promise<MatchRequest>;

  /**
   * Find all PENDING match requests involving any of the given teams.
   * Used to cancel other pending requests when a match is accepted.
   */
  findPendingByTeams(teamIds: string[]): Promise<MatchRequest[]>;

  /**
   * Find all match requests (admin only).
   */
  findAll(): Promise<MatchRequest[]>;
}

export const MATCHMAKING_REPO = Symbol('MATCHMAKING_REPO');

// Made with Bob