import { apiClient } from '@/shared/api/client';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export type TeamStatus = 'ACTIVE' | 'BLOCKED';
export type TeamAvailability = 'AVAILABLE' | 'UNAVAILABLE';
export type MemberStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export interface Team {
  id: string;
  name: string;
  createdById: string;
  status: TeamStatus;
  availability: TeamAvailability;
  images: string[];
  creationFeePaid: boolean;
  cityId: string;
  createdAt: string;
  updatedAt: string;
  city?: {
    id: string;
    nameFa: string;
    namePs: string;
  };
  members?: TeamMember[];
  _count?: {
    members: number;
  };
}

export interface TeamMember {
  id: string;
  teamId: string;
  userId: string;
  status: MemberStatus;
  joinedAt: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    profileImage: string | null;
  };
}

export interface CreateTeamPayload {
  name: string;
  cityId: string;
}

export interface UpdateTeamPayload {
  name?: string;
}

export interface InvitePlayerPayload {
  userId: string;
}

export interface RespondInvitePayload {
  accept: boolean;
}

export interface SetAvailabilityPayload {
  availability: TeamAvailability;
}

// ─────────────────────────────────────────────────────────────────────────────
// API FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

export const teamsApi = {
  /**
   * Create a new team
   * @param payload - Team name and city ID
   * @returns Created team
   */
  createTeam: async (payload: CreateTeamPayload): Promise<Team> => {
    const response = await apiClient.post('/teams', payload);
    return response.data;
  },

  /**
   * Get my teams (where I'm a member)
   * @returns Array of teams with member details
   */
  getMyTeams: async (): Promise<Team[]> => {
    const response = await apiClient.get('/teams/mine');
    return response.data;
  },

  /**
   * Get available teams for matchmaking
   * @param excludeTeamId - Optional team ID to exclude from results
   * @returns Array of available teams
   */
  getAvailableTeams: async (excludeTeamId?: string): Promise<Team[]> => {
    const params = excludeTeamId ? { excludeTeamId } : {};
    const response = await apiClient.get('/teams/available', { params });
    return response.data;
  },

  /**
   * Get a team by ID (public endpoint)
   * @param id - Team ID
   * @returns Team with members
   */
  getTeamById: async (id: string): Promise<Team> => {
    const response = await apiClient.get(`/teams/${id}`);
    return response.data;
  },

  /**
   * Update team information
   * @param id - Team ID
   * @param payload - Updated team data
   * @returns Updated team
   */
  updateTeam: async (id: string, payload: UpdateTeamPayload): Promise<Team> => {
    const response = await apiClient.patch(`/teams/${id}`, payload);
    return response.data;
  },

  /**
   * Upload team images (max 3)
   * @param id - Team ID
   * @param files - Array of image files
   * @returns Updated team
   */
  uploadImages: async (id: string, files: File[]): Promise<Team> => {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('images', file);
    });
    const response = await apiClient.post(`/teams/${id}/images`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Set team availability for matchmaking
   * @param id - Team ID
   * @param payload - Availability status
   * @returns Updated team
   */
  setAvailability: async (id: string, payload: SetAvailabilityPayload): Promise<Team> => {
    const response = await apiClient.patch(`/teams/${id}/availability`, payload);
    return response.data;
  },

  /**
   * Invite a player to the team
   * @param id - Team ID
   * @param payload - User ID to invite
   * @returns Success message
   */
  invitePlayer: async (id: string, payload: InvitePlayerPayload): Promise<{ message: string }> => {
    const response = await apiClient.post(`/teams/${id}/invites`, payload);
    return response.data;
  },

  /**
   * Respond to a team invitation
   * @param id - Team ID
   * @param payload - Accept or reject
   * @returns Success message
   */
  respondToInvite: async (id: string, payload: RespondInvitePayload): Promise<{ message: string }> => {
    const response = await apiClient.patch(`/teams/${id}/invites/respond`, payload);
    return response.data;
  },
};

// Made with Bob