import { apiClient } from '@/shared/api/client';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export type PaymentMethod = 'ONLINE' | 'IN_PERSON';
export type PaymentStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'REFUNDED';

export interface Booking {
  id: string;
  slotId: string;
  playerId: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalAfn: string;
  platformCutPercent: string;
  platformCutAfn: string;
  clubAmountAfn: string;
  gatewayName: string | null;
  gatewayTransactionId: string | null;
  inPersonConfirmedById: string | null;
  inPersonConfirmedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  slot?: {
    id: string;
    clubId: string;
    startUtc: string;
    endUtc: string;
    priceAfn: string;
    status: string;
    club?: {
      id: string;
      name: string;
      location: string;
    };
  };
}

export interface CreateBookingPayload {
  slotId: string;
  paymentMethod: PaymentMethod;
  gateway?: 'hesabpay' | 'epay';
}

export interface CreateBookingResponse {
  booking: Booking;
  checkoutUrl?: string; // Only for ONLINE payment
}

// ─────────────────────────────────────────────────────────────────────────────
// API FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

export const bookingsApi = {
  /**
   * Create a new booking
   * @param payload - Booking details (slotId, paymentMethod, gateway)
   * @returns Booking object and payment URL (if ONLINE)
   */
  createBooking: async (payload: CreateBookingPayload): Promise<CreateBookingResponse> => {
    const response = await apiClient.post('/bookings', payload);
    return response.data;
  },

  /**
   * Get my bookings (requires PLAYER role)
   * @returns Array of bookings with slot and club details
   */
  getMyBookings: async (): Promise<Booking[]> => {
    const response = await apiClient.get('/bookings/mine');
    return response.data;
  },

  /**
   * Get a single booking by ID
   * @param id - Booking ID
   * @returns Booking with slot and club details
   */
  getBookingById: async (id: string): Promise<Booking> => {
    const response = await apiClient.get(`/bookings/${id}`);
    return response.data;
  },

  /**
   * Cancel a booking
   * @param id - Booking ID
   * @returns Updated booking
   */
  cancelBooking: async (id: string): Promise<Booking> => {
    const response = await apiClient.patch(`/bookings/${id}/cancel`);
    return response.data;
  },

  /**
   * Confirm in-person payment (CLUB_OWNER only)
   * @param id - Booking ID
   * @returns Updated booking
   */
  confirmInPerson: async (id: string): Promise<Booking> => {
    const response = await apiClient.patch(`/bookings/${id}/confirm-inperson`);
    return response.data;
  },

  /**
   * Get bookings for a club (CLUB_OWNER only)
   * @param clubId - Club ID
   * @returns Array of bookings for the club
   */
  getClubBookings: async (clubId: string): Promise<Booking[]> => {
    const response = await apiClient.get(`/bookings/club/${clubId}`);
    return response.data;
  },
};

// Made with Bob