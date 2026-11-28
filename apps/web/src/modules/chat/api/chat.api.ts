import { apiClient } from '@/shared/api/client';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  matchRequestId: string;
  senderId: string;
  body: string;
  sentAt: string;
  sender?: {
    id: string;
    fullName: string;
    profileImage: string | null;
  };
}

export interface SendMessagePayload {
  matchRequestId: string;
  body: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// CHAT API
// ─────────────────────────────────────────────────────────────────────────────

export const chatApi = {
  /**
   * Get chat message history for a match request
   * Returns last 100 messages in chronological order
   * User must be a member of either team
   * Match request must be ACCEPTED
   */
  getMessages: async (matchRequestId: string): Promise<ChatMessage[]> => {
    const response = await apiClient.get(`/chat/${matchRequestId}/messages`);
    return response.data;
  },
};

// Made with Bob