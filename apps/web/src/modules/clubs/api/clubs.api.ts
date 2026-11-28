import { apiClient } from '@/shared/api/client';
import type { City } from '@/shared/api/cities.api';

// Re-export City for convenience
export type { City };

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export type ClubStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED';
export type ClubRegistrationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Club {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  location: string;
  cityId: string;
  googleMapsLink: string | null;
  status: ClubStatus;
  images: string[];
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  city?: City;
}

export interface ClubRegistrationRequest {
  id: string;
  ownerId: string;
  clubNumber: number;
  status: ClubRegistrationStatus;
  feePaid: boolean;
  feeAmountAfn: string;
  name: string;
  description: string;
  location: string;
  cityId: string;
  googleMapsLink: string | null;
  images: string[];
  rejectionReason: string | null;
  reviewedById: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformStats {
  clubsCount: number;
  usersCount: number;
  bookingsCount: number;
  citiesCount: number;
}

export interface CreateRegistrationRequestPayload {
  name: string;
  description: string;
  location: string;
  cityId: string;
  googleMapsLink?: string;
}

export interface UpdateClubPayload {
  name?: string;
  description?: string;
  location?: string;
  googleMapsLink?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// API FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

export const clubsApi = {
  // ── Public Endpoints ─────────────────────────────────────────────────────────

  /**
   * Get all approved clubs (public endpoint)
   * @param search - Optional search query
   * @param cityId - Optional city filter
   */
  getApprovedClubs: async (search?: string, cityId?: string): Promise<Club[]> => {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (cityId) params.cityId = cityId;
    const response = await apiClient.get('/clubs', { params });
    return response.data;
  },

  /**
   * Get a single club by ID (public endpoint)
   */
  getClubById: async (id: string): Promise<Club> => {
    const response = await apiClient.get(`/clubs/${id}`);
    return response.data;
  },

  /**
   * Get platform statistics (public endpoint)
   */
  getStats: async (): Promise<PlatformStats> => {
    const response = await apiClient.get('/clubs/stats');
    return response.data;
  },

  // ── Club Owner Endpoints ─────────────────────────────────────────────────────

  /**
   * Submit a club registration request (requires CLUB_OWNER role)
   */
  submitRegistrationRequest: async (
    payload: CreateRegistrationRequestPayload,
  ): Promise<ClubRegistrationRequest> => {
    const response = await apiClient.post('/clubs/registration-requests', payload);
    return response.data;
  },

  /**
   * Get my registration requests (requires CLUB_OWNER role)
   */
  getMyRegistrationRequests: async (): Promise<ClubRegistrationRequest[]> => {
    const response = await apiClient.get('/clubs/registration-requests/me');
    return response.data;
  },

  /**
   * Get my club (requires CLUB_OWNER role)
   */
  getMyClub: async (): Promise<Club> => {
    const response = await apiClient.get('/clubs/mine');
    return response.data;
  },

  /**
   * Get all my clubs (requires CLUB_OWNER role)
   */
  getMyClubs: async (): Promise<Club[]> => {
    const response = await apiClient.get('/clubs/mine/all');
    return response.data;
  },

  /**
   * Update club details (requires CLUB_OWNER role)
   */
  updateClub: async (id: string, payload: UpdateClubPayload): Promise<Club> => {
    const response = await apiClient.patch(`/clubs/${id}`, payload);
    return response.data;
  },

  /**
   * Upload club images (requires CLUB_OWNER role)
   * @param id - Club ID
   * @param files - Array of image files (max 5)
   */
  uploadImages: async (id: string, files: File[]): Promise<Club> => {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });
    const response = await apiClient.post(`/clubs/${id}/images`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Remove a club image (requires CLUB_OWNER role)
   */
  removeImage: async (id: string, url: string): Promise<Club> => {
    const response = await apiClient.delete(`/clubs/${id}/images`, {
      data: { url },
    });
    return response.data;
  },
};

// Cities API moved to @/shared/api/cities.api.ts

// Made with Bob
