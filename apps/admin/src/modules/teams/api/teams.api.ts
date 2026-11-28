import { apiClient } from '@/shared/api/client';

export const teamsApi = {
  list: async (): Promise<unknown[]> => (await apiClient.get('/teams')).data,
  block: async (id: string) => (await apiClient.patch(`/teams/${id}/block`)).data,
  unblock: async (id: string) => (await apiClient.patch(`/teams/${id}/unblock`)).data,
};
