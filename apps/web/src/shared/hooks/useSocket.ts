'use client';

import { useEffect, useRef, useCallback } from 'react';
import socketService from '../services/socket.service';
import { useAuth } from '../context/AuthContext';

interface ChatMessage {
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

interface UseSocketOptions {
  matchRequestId?: string;
  onMessage?: (message: ChatMessage) => void;
  onError?: (error: { message: string }) => void;
  autoConnect?: boolean;
}

export function useSocket(options: UseSocketOptions = {}) {
  const { matchRequestId, onMessage, onError, autoConnect = true } = options;
  const { isAuthenticated } = useAuth();
  const isConnectedRef = useRef(false);

  // Connect to socket
  const connect = useCallback(() => {
    if (!isAuthenticated) {
      console.warn('Cannot connect socket: user not authenticated');
      return;
    }

    try {
      socketService.connect();
      isConnectedRef.current = true;
    } catch (error) {
      console.error('Failed to connect socket:', error);
      isConnectedRef.current = false;
    }
  }, [isAuthenticated]);

  // Disconnect from socket
  const disconnect = useCallback(() => {
    socketService.disconnect();
    isConnectedRef.current = false;
  }, []);

  // Join a chat room
  const joinRoom = useCallback((roomId: string) => {
    if (!socketService.isConnected()) {
      console.warn('Socket not connected, attempting to connect...');
      connect();
    }
    socketService.joinRoom(roomId);
  }, [connect]);

  // Leave a chat room
  const leaveRoom = useCallback((roomId: string) => {
    if (socketService.isConnected()) {
      socketService.leaveRoom(roomId);
    }
  }, []);

  // Send a message
  const sendMessage = useCallback((roomId: string, message: string) => {
    if (!socketService.isConnected()) {
      throw new Error('Socket not connected');
    }
    socketService.sendMessage(roomId, message);
  }, []);

  // Setup socket connection and listeners
  useEffect(() => {
    if (!isAuthenticated || !autoConnect) {
      return;
    }

    // Connect socket
    connect();

    // Setup message listener if provided
    if (onMessage) {
      socketService.onMessage(onMessage);
    }

    // Setup error listener if provided
    if (onError) {
      socketService.onError(onError);
    }

    // Join room if matchRequestId provided
    if (matchRequestId) {
      joinRoom(matchRequestId);
    }

    // Cleanup
    return () => {
      if (matchRequestId) {
        leaveRoom(matchRequestId);
      }
      
      if (onMessage) {
        socketService.offMessage(onMessage as (...args: unknown[]) => void);
      }
      
      if (onError) {
        socketService.offError(onError as (...args: unknown[]) => void);
      }
    };
  }, [isAuthenticated, autoConnect, matchRequestId, onMessage, onError, connect, joinRoom, leaveRoom]);

  return {
    isConnected: socketService.isConnected(),
    connect,
    disconnect,
    joinRoom,
    leaveRoom,
    sendMessage,
  };
}

// Made with Bob
