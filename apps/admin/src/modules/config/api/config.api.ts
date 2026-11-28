import { apiClient } from '@/shared/api/client';

export interface PlatformConfig {
  key: string;
  value: string;
  isActive: boolean;
  description?: string;
}

export const configApi = {
  list: async (): Promise<PlatformConfig[]> =>
    (await apiClient.get('/platform-config')).data,
  update: async (key: string, data: { value?: string; isActive?: boolean }) =>
    (await apiClient.patch(`/platform-config/${key}`, data)).data,
};
