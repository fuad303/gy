import { io, Socket } from 'socket.io-client';

class SocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect(): Socket {
    if (this.socket?.connected) {
      return this.socket;
    }

    const socketUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

    this.socket = io(socketUrl, {
      withCredentials: true, // Send cookies with requests
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: this.maxReconnectAttempts,
    });

    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket?.id);
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('Max reconnection attempts reached');
        this.disconnect();
      }
    });

    return this.socket;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  // Join a chat room (match request)
  joinRoom(matchRequestId: string): void {
    if (!this.socket?.connected) {
      throw new Error('Socket not connected');
    }
    this.socket.emit('join_room', { matchRequestId });
  }

  // Leave a chat room
  leaveRoom(matchRequestId: string): void {
    if (!this.socket?.connected) {
      return;
    }
    this.socket.emit('leave_room', { matchRequestId });
  }

  // Send a message
  sendMessage(matchRequestId: string, message: string): void {
    if (!this.socket?.connected) {
      throw new Error('Socket not connected');
    }
    this.socket.emit('send_message', { matchRequestId, message });
  }

  // Listen for incoming messages
  onMessage(callback: (data: {
    id: string;
    matchRequestId: string;
    senderId: string;
    body: string;
    sentAt: string;
    sender: {
      id: string;
      fullName: string;
      profileImage: string | null;
    };
  }) => void): void {
    if (!this.socket) {
      throw new Error('Socket not initialized');
    }
    this.socket.on('new_message', callback);
  }

  // Remove message listener
  offMessage(callback?: (...args: unknown[]) => void): void {
    if (!this.socket) {
      return;
    }
    if (callback) {
      this.socket.off('new_message', callback);
    } else {
      this.socket.off('new_message');
    }
  }

  // Listen for errors
  onError(callback: (error: { message: string }) => void): void {
    if (!this.socket) {
      throw new Error('Socket not initialized');
    }
    this.socket.on('error', callback);
  }

  // Remove error listener
  offError(callback?: (...args: unknown[]) => void): void {
    if (!this.socket) {
      return;
    }
    if (callback) {
      this.socket.off('error', callback);
    } else {
      this.socket.off('error');
    }
  }
}

// Singleton instance
const socketService = new SocketService();
export default socketService;

// Made with Bob
