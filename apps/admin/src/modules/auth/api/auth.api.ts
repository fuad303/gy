import { apiClient } from '@/shared/api/client';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
}

export const authApi = {
  getSession: async (): Promise<SessionUser | null> => {
    const { data } = await apiClient.get('/auth/me');
    return data?.user ?? data ?? null;
  },
  logout: async () => {
    await apiClient.post('/auth/sign-out');
  },
};
