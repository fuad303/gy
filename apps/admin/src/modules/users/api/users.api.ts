import { apiClient } from '@/shared/api/client';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  preferredLanguage?: string;
  createdAt: string;
}

export const usersApi = {
  list: async (): Promise<AdminUser[]> => (await apiClient.get('/users')).data,
  block: async (id: string) =>
    (await apiClient.patch(`/users/${id}/block`)).data,
  unblock: async (id: string) =>
    (await apiClient.patch(`/users/${id}/unblock`)).data,
  pendingClubOwners: async (): Promise<AdminUser[]> =>
    (await apiClient.get('/users/pending-club-owners')).data,
};
