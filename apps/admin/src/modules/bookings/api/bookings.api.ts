import { apiClient } from '@/shared/api/client';

export interface Booking {
  id: string;
  paymentMethod: string;
  paymentStatus: string;
  approvalStatus?: string;
  totalAfn: string;
  createdAt: string;
  player?: { id: string; name: string; email: string };
  slot?: { id: string; startUtc: string; club?: { id: string; name: string } };
}

export const bookingsApi = {
  list: async (params?: Record<string, string>): Promise<Booking[]> =>
    (await apiClient.get('/bookings', { params })).data,
};
