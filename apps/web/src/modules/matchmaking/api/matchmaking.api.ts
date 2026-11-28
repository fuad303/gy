import { apiClient } from '@/shared/api/client';
import type { Team } from '@/modules/teams/types';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export type MatchStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';

export interface MatchRequest {
  id: string;
  requestingTeamId: string;
  targetTeamId: string;
  status: MatchStatus;
  feePaid: boolean;
  feeAmountAfn: string;
  createdAt: string;
  updatedAt: string;
  requestingTeam?: Team;
  targetTeam?: Team;
}

export interface SendRequestPayload {
  requestingTeamId: string;
  targetTeamId: string;
}

export interface RespondRequestPayload {
  accept: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// MATCHMAKING API
// ─────────────────────────────────────────────────────────────────────────────

export const matchmakingApi = {
  /**
   * Send a match request from one team to another
   * Requires PLAYER role
   * Both teams must be AVAILABLE and ACTIVE
   */
  sendRequest: async (payload: SendRequestPayload): Promise<MatchRequest> => {
    const response = await apiClient.post('/matchmaking/requests', payload);
    return response.data;
  },

  /**
   * Get all match requests for teams the user is a member of
   * Returns both sent and received requests
   */
  getMyRequests: async (): Promise<MatchRequest[]> => {
    const response = await apiClient.get('/matchmaking/requests/mine');
    return response.data;
  },

  /**
   * Accept or reject a match request
   * User must be a member of the target team
   * If accepted: cancels all other pending requests, sets both teams UNAVAILABLE
   */
  respondToRequest: async (
    requestId: string,
    payload: RespondRequestPayload
  ): Promise<MatchRequest> => {
    const response = await apiClient.patch(
      `/matchmaking/requests/${requestId}/respond`,
      payload
    );
    return response.data;
  },

  /**
   * Get all match requests (admin only)
   */
  getAllRequests: async (): Promise<MatchRequest[]> => {
    const response = await apiClient.get('/matchmaking/requests');
    return response.data;
  },
};

// Made with Bob