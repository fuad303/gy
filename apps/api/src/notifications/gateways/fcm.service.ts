import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { initializeApp, cert, App } from 'firebase-admin/app';
import { getMessaging, Message, MulticastMessage } from 'firebase-admin/messaging';
import { IFcmGateway } from './fcm.interface.js';

/**
 * FCM (Firebase Cloud Messaging) gateway implementation.
 *
 * Architecture:
 * - Uses Firebase Admin SDK for push notifications
 * - Initialized with service account credentials from env vars
 * - Does NOT throw on delivery failures — logs and returns false
 * - Handles invalid tokens gracefully
 */
@Injectable()
export class FcmService implements IFcmGateway {
  private readonly logger = new Logger(FcmService.name);
  private app: App | null = null;

  constructor(private readonly config: ConfigService) {
    this.initializeFirebase();
  }

  private initializeFirebase(): void {
    try {
      const projectId = this.config.get<string>('FIREBASE_PROJECT_ID');
      const privateKey = this.config.get<string>('FIREBASE_PRIVATE_KEY')?.replace(/\\n/g, '\n');
      const clientEmail = this.config.get<string>('FIREBASE_CLIENT_EMAIL');

      if (!projectId || !privateKey || !clientEmail) {
        this.logger.warn('Firebase credentials not configured — FCM disabled');
        return;
      }

      this.app = initializeApp({
        credential: cert({
          projectId,
          privateKey,
          clientEmail,
        }),
      });

      this.logger.log('Firebase Admin SDK initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize Firebase Admin SDK', error);
      this.app = null;
    }
  }

  async sendToDevice(token: string, notification: { title: string; body: string }): Promise<boolean> {
    if (!this.app) {
      this.logger.warn('FCM not initialized — skipping notification');
      return false;
    }

    try {
      const message: Message = {
        token,
        notification: {
          title: notification.title,
          body: notification.body,
        },
      };

      await getMessaging(this.app).send(message);
      this.logger.log(`FCM notification sent to device: ${token.substring(0, 10)}...`);
      return true;
    } catch (error: any) {
      // Invalid token or delivery failure — log and return false
      if (error.code === 'messaging/invalid-registration-token' ||
          error.code === 'messaging/registration-token-not-registered') {
        this.logger.warn(`Invalid FCM token: ${token.substring(0, 10)}...`);
      } else {
        this.logger.error(`FCM delivery failed: ${error.message}`);
      }
      return false;
    }
  }

  async sendToDevices(
    tokens: string[],
    notification: { title: string; body: string },
  ): Promise<boolean[]> {
    if (!this.app) {
      this.logger.warn('FCM not initialized — skipping notifications');
      return tokens.map(() => false);
    }

    if (tokens.length === 0) {
      return [];
    }

    try {
      const message: MulticastMessage = {
        tokens,
        notification: {
          title: notification.title,
          body: notification.body,
        },
      };

      const response = await getMessaging(this.app).sendEachForMulticast(message);
      
      this.logger.log(
        `FCM multicast: ${response.successCount}/${tokens.length} delivered successfully`,
      );

      // Map response to boolean array
      return response.responses.map((resp) => resp.success);
    } catch (error: any) {
      this.logger.error(`FCM multicast failed: ${error.message}`);
      return tokens.map(() => false);
    }
  }
}

// Made with Bob