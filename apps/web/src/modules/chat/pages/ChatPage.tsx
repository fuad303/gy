'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { chatApi } from '../api/chat.api';
import { matchmakingApi } from '@/modules/matchmaking/api/matchmaking.api';
import { MessageBubble } from '../components/MessageBubble';
import { ChatInput } from '../components/ChatInput';
import { LoadingSpinner, Typography, Button } from '@/design-system';
import { QUERY_KEYS } from '@/shared/cache/invalidation';
import { useAuth } from '@/shared/context/AuthContext';
import { useSocket } from '@/shared/hooks/useSocket';
import type { ChatMessage } from '../types';

export function ChatPage() {
  const t = useTranslations('chat');
  const { user } = useAuth();
  const router = useRouter();
  const params = useParams();
  const matchRequestId = params.matchRequestId as string;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [socketError, setSocketError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch match request details
  const { data: matchRequest, isLoading: matchLoading } = useQuery({
    queryKey: QUERY_KEYS.matchmaking.detail(matchRequestId),
    queryFn: async () => {
      const requests = await matchmakingApi.getMyRequests();
      return requests.find((r) => r.id === matchRequestId);
    },
  });

  // Fetch initial message history
  const { data: initialMessages = [], isLoading: messagesLoading } = useQuery({
    queryKey: QUERY_KEYS.chatMessages(matchRequestId),
    queryFn: () => chatApi.getMessages(matchRequestId),
  });

  // Message handler with deduplication
  const handleMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => {
      // Check if message already exists (by id)
      const exists = prev.some((m) => m.id === message.id);
      if (exists) return prev;
      return [...prev, message];
    });
  }, []);

  // Error handler
  const handleError = useCallback((error: { message: string }) => {
    console.error('Chat error:', error.message);
    setSocketError(error.message);
  }, []);

  // Socket.io integration
  const { isConnected, sendMessage: socketSendMessage } = useSocket({
    matchRequestId,
    onMessage: handleMessage,
    onError: handleError,
    autoConnect: true,
  });

  // Initialize messages from API with merge (don't overwrite socket messages)
  useEffect(() => {
    if (initialMessages.length > 0) {
      setMessages((prev) => {
        // Merge API messages with existing socket messages, deduplicate by id
        const merged = [...prev];
        for (const apiMsg of initialMessages) {
          const exists = merged.some((m) => m.id === apiMsg.id);
          if (!exists) {
            merged.push(apiMsg);
          }
        }
        // Sort by sentAt to maintain chronological order
        return merged.sort((a, b) =>
          new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime()
        );
      });
    }
  }, [initialMessages]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (body: string) => {
    if (!isConnected) {
      setSocketError('Not connected to chat server');
      return;
    }

    try {
      socketSendMessage(matchRequestId, body);
      setSocketError(null);
    } catch (error) {
      console.error('Failed to send message:', error);
      setSocketError('Failed to send message');
    }
  };

  if (matchLoading || messagesLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!matchRequest) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <Typography variant="h2" className="mb-4">
          {t('matchNotFound')}
        </Typography>
        <Button variant="primary" onClick={() => router.push('/matchmaking')}>
          {t('backToMatchmaking')}
        </Button>
      </div>
    );
  }

  if (matchRequest.status !== 'ACCEPTED') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <Typography variant="h2" className="mb-4">
          {t('matchNotAccepted')}
        </Typography>
        <Typography variant="body" className="text-gray-600 mb-6">
          {t('matchNotAcceptedDesc')}
        </Typography>
        <Button variant="primary" onClick={() => router.push('/matchmaking')}>
          {t('backToMatchmaking')}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-4 flex items-center gap-3">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => router.back()}
          className="flex items-center gap-1"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          {t('back')}
        </Button>

        <div className="flex-1">
          <Typography variant="h4">
            {matchRequest.requestingTeam?.name} vs {matchRequest.targetTeam?.name}
          </Typography>
          {!isConnected && (
            <Typography variant="caption" className="text-orange-600">
              {t('connecting')}
            </Typography>
          )}
          {socketError && (
            <Typography variant="caption" className="text-red-600">
              {socketError}
            </Typography>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <svg
              className="w-16 h-16 text-gray-400 mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
            <Typography variant="h3" className="mb-2">
              {t('noMessages')}
            </Typography>
            <Typography variant="body" className="text-gray-600">
              {t('startConversation')}
            </Typography>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                isOwnMessage={message.senderId === user?.id}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input Area */}
      <div className="bg-white border-t border-gray-200 p-4">
        <ChatInput onSendMessage={handleSendMessage} disabled={!isConnected} />
      </div>
    </div>
  );
}

// Made with Bob