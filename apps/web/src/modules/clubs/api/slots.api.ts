import { apiClient } from '@/shared/api/client';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export type SlotStatus = 'AVAILABLE' | 'BOOKED' | 'LOCKED' | 'INACTIVE';

export interface Slot {
  id: string;
  clubId: string;
  startUtc: string; // ISO 8601 datetime in UTC
  endUtc: string; // ISO 8601 datetime in UTC
  priceAfn: string; // Decimal as string
  status: SlotStatus;
  createdAt: string;
  updatedAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// API FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

export const slotsApi = {
  /**
   * Get available slots for a club by date
   * @param clubId - Club ID
   * @param date - Date in YYYY-MM-DD format (Afghanistan timezone)
   * @returns Array of slots for the specified date
   */
  getSlotsByDate: async (clubId: string, date: string): Promise<Slot[]> => {
    const response = await apiClient.get(`/clubs/${clubId}/slots`, {
      params: { date },
    });
    return response.data;
  },

  /**
   * Get slots for a club by date range
   * @param clubId - Club ID
   * @param from - Start date in YYYY-MM-DD format
   * @param to - End date in YYYY-MM-DD format
   * @returns Array of slots in the date range
   */
  getSlotsByDateRange: async (
    clubId: string,
    from: string,
    to: string
  ): Promise<Slot[]> => {
    const response = await apiClient.get(`/clubs/${clubId}/slots/range`, {
      params: { from, to },
    });
    return response.data;
  },
};

// Made with Bob