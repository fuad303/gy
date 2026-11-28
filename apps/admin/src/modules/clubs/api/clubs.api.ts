import { apiClient } from '@/shared/api/client';

export interface RegistrationRequest {
  id: string;
  ownerId: string;
  clubNumber: number;
  name: string;
  description: string;
  location: string;
  cityId: string;
  status: string;
  rejectionReason?: string | null;
  createdAt: string;
  owner?: { id: string; name: string; email: string };
}

export interface Club {
  id: string;
  name: string;
  ownerId: string;
  status: string;
  cityId: string;
  location: string;
  cutType: 'PERCENTAGE' | 'FLAT';
  cutValue: string;
  cutActive: boolean;
  bookingApprovalMode: 'AUTO' | 'MANUAL';
  createdAt: string;
  owner?: { id: string; name: string; email: string };
}

export interface ArBalance {
  totalOwedAfn: string;
  totalPaidAfn: string;
  remainingAfn: string;
  unsettledEntries: unknown[];
}

export const clubsApi = {
  registrationRequests: async (): Promise<RegistrationRequest[]> =>
    (await apiClient.get('/clubs/admin/registration-requests')).data,
  approveRequest: async (id: string, data: Record<string, unknown>) =>
    (await apiClient.patch(`/clubs/admin/registration-requests/${id}/approve`, data)).data,
  rejectRequest: async (id: string, reason: string) =>
    (await apiClient.patch(`/clubs/admin/registration-requests/${id}/reject`, { reason })).data,
  allClubs: async (): Promise<Club[]> => (await apiClient.get('/clubs/admin/all')).data,
  approve: async (id: string) => (await apiClient.patch(`/clubs/${id}/approve`)).data,
  reject: async (id: string, reason?: string) =>
    (await apiClient.patch(`/clubs/${id}/reject`, { reason })).data,
  block: async (id: string) => (await apiClient.patch(`/clubs/${id}/block`)).data,
  unblock: async (id: string) => (await apiClient.patch(`/clubs/${id}/unblock`)).data,
  updateCut: async (id: string, data: { cutType: string; cutValue: number; cutActive: boolean; bookingApprovalMode?: string }) =>
    (await apiClient.patch(`/clubs/admin/${id}/cut`, data)).data,
  arBalance: async (id: string): Promise<ArBalance> =>
    (await apiClient.get(`/clubs/admin/${id}/ar`)).data,
  arEntries: async (id: string) => (await apiClient.get(`/clubs/admin/${id}/ar/entries`)).data,
  recordArPayment: async (id: string, data: { amountAfn: number; note?: string }) =>
    (await apiClient.post(`/clubs/admin/${id}/ar/payment`, data)).data,
};
