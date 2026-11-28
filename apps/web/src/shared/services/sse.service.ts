export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

type NotificationCallback = (notification: Notification) => void;
type ErrorCallback = (error: Error) => void;

class SSEService {
  private eventSource: EventSource | null = null;
  private listeners: NotificationCallback[] = [];
  private errorListeners: ErrorCallback[] = [];
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private reconnectDelay = 3000;
  private maxReconnectDelay = 30000;
  private currentReconnectDelay = 3000;

  connect(): void {
    if (this.eventSource) {
      return; // Already connected
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    const sseUrl = `${apiUrl}/notifications/stream`;

    try {
      this.eventSource = new EventSource(sseUrl, {
        withCredentials: true, // Send cookies with requests
      });

      this.eventSource.onopen = () => {
        console.log('SSE connection established');
        this.currentReconnectDelay = this.reconnectDelay; // Reset delay on successful connection
      };

      this.eventSource.onmessage = (event) => {
        try {
          const notification: Notification = JSON.parse(event.data);
          this.notifyListeners(notification);
        } catch (error) {
          console.error('Failed to parse SSE message:', error);
        }
      };

      this.eventSource.onerror = (error) => {
        console.error('SSE connection error:', error);
        this.disconnect();
        this.scheduleReconnect();
        this.notifyErrorListeners(new Error('SSE connection failed'));
      };
    } catch (error) {
      console.error('Failed to create SSE connection:', error);
      this.scheduleReconnect();
    }
  }

  disconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) {
      return; // Already scheduled
    }

    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = null;
      console.log(`Attempting to reconnect SSE (delay: ${this.currentReconnectDelay}ms)`);
      this.connect();
      
      // Exponential backoff
      this.currentReconnectDelay = Math.min(
        this.currentReconnectDelay * 2,
        this.maxReconnectDelay
      );
    }, this.currentReconnectDelay);
  }

  onNotification(callback: NotificationCallback): () => void {
    this.listeners.push(callback);
    
    // Return unsubscribe function
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  onError(callback: ErrorCallback): () => void {
    this.errorListeners.push(callback);
    
    // Return unsubscribe function
    return () => {
      this.errorListeners = this.errorListeners.filter((cb) => cb !== callback);
    };
  }

  private notifyListeners(notification: Notification): void {
    this.listeners.forEach((callback) => {
      try {
        callback(notification);
      } catch (error) {
        console.error('Error in notification listener:', error);
      }
    });
  }

  private notifyErrorListeners(error: Error): void {
    this.errorListeners.forEach((callback) => {
      try {
        callback(error);
      } catch (err) {
        console.error('Error in error listener:', err);
      }
    });
  }

  isConnected(): boolean {
    return this.eventSource?.readyState === EventSource.OPEN;
  }
}

// Singleton instance
const sseService = new SSEService();
export default sseService;

// Made with Bob
