import { apiClient } from './client';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export interface City {
  id: string;
  nameFa: string;
  namePs: string;
  isActive: boolean;
  sortOrder: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// CITIES API
// ─────────────────────────────────────────────────────────────────────────────

export const citiesApi = {
  /**
   * Get all active cities (public endpoint)
   */
  getActiveCities: async (): Promise<City[]> => {
    const response = await apiClient.get('/cities');
    return response.data;
  },
};

// Made with Bob
