import { apiClient } from '@/shared/api/client';
import type { Club, Slot, Booking } from '../types';

/**
 * Dashboard API
 * All API calls for club owner dashboard
 */
export const dashboardApi = {
  /**
   * Get my club (first owned club)
   */
  getMyClub: async (): Promise<Club> => {
    const { data } = await apiClient.get('/clubs/mine');
    return data;
  },

  /**
   * Get all my clubs
   */
  getMyClubs: async (): Promise<Club[]> => {
    const { data } = await apiClient.get('/clubs/mine/all');
    return data;
  },

  /**
   * Get slots for a club by date range
   */
  getSlotsByDateRange: async (
    clubId: string,
    from: string,
    to: string
  ): Promise<Slot[]> => {
    const { data } = await apiClient.get(`/clubs/${clubId}/slots/range`, {
      params: { from, to },
    });
    return data;
  },

  /**
   * Get slots for a club by specific date
   */
  getSlotsByDate: async (clubId: string, date: string): Promise<Slot[]> => {
    const { data } = await apiClient.get(`/clubs/${clubId}/slots`, {
      params: { date },
    });
    return data;
  },

  /**
   * Activate a new slot
   */
  activateSlot: async (
    clubId: string,
    slotData: {
      date: string;
      startHour: number;
      priceAfn: string;
    }
  ): Promise<Slot> => {
    const { data } = await apiClient.post(`/clubs/${clubId}/slots`, slotData);
    return data;
  },

  /**
   * Deactivate a slot
   */
  deactivateSlot: async (slotId: string): Promise<void> => {
    await apiClient.delete(`/slots/${slotId}`);
  },

  /**
   * Get bookings for a club
   */
  getClubBookings: async (clubId: string): Promise<Booking[]> => {
    const { data } = await apiClient.get(`/bookings/club/${clubId}`);
    return data;
  },

  /**
   * Confirm in-person payment
   */
  confirmInPersonPayment: async (bookingId: string): Promise<Booking> => {
    const { data } = await apiClient.patch(`/bookings/${bookingId}/confirm-inperson`);
    return data;
  },

  /**
   * Cancel a booking
   */
  cancelBooking: async (bookingId: string): Promise<Booking> => {
    const { data } = await apiClient.patch(`/bookings/${bookingId}/cancel`);
    return data;
  },
};

// Made with Bob