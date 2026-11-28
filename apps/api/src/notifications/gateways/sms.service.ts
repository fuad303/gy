import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { ISmsGateway } from './sms.interface.js';

/**
 * SMS gateway implementation.
 *
 * Architecture:
 * - Uses Afghan SMS gateway provider via HTTP API
 * - Configured via SMS_GATEWAY_URL and SMS_GATEWAY_KEY env vars
 * - Does NOT throw on delivery failures — logs and returns false
 * - Handles network errors and invalid responses gracefully
 */
@Injectable()
export class SmsService implements ISmsGateway {
  private readonly logger = new Logger(SmsService.name);
  private readonly client: AxiosInstance | null = null;
  private readonly apiKey: string | null = null;

  constructor(private readonly config: ConfigService) {
    const gatewayUrl = this.config.get<string>('SMS_GATEWAY_URL');
    const apiKey = this.config.get<string>('SMS_GATEWAY_KEY');

    if (!gatewayUrl || !apiKey) {
      this.logger.warn('SMS gateway not configured — SMS disabled');
      return;
    }

    this.apiKey = apiKey;
    this.client = axios.create({
      baseURL: gatewayUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.logger.log('SMS gateway initialized successfully');
  }

  async send(phoneNumber: string, message: string): Promise<boolean> {
    if (!this.client || !this.apiKey) {
      this.logger.warn('SMS gateway not initialized — skipping SMS');
      return false;
    }

    try {
      // Afghan SMS gateway API format (adjust based on actual provider)
      const response = await this.client.post('/send', {
        apiKey: this.apiKey,
        to: phoneNumber,
        message,
      });

      if (response.status === 200 && response.data?.success) {
        this.logger.log(`SMS sent successfully to ${phoneNumber}`);
        return true;
      } else {
        this.logger.warn(`SMS delivery failed: ${response.data?.message || 'Unknown error'}`);
        return false;
      }
    } catch (error: any) {
      if (error.response) {
        this.logger.error(
          `SMS gateway error: ${error.response.status} - ${error.response.data?.message || 'Unknown error'}`,
        );
      } else if (error.request) {
        this.logger.error('SMS gateway network error: No response received');
      } else {
        this.logger.error(`SMS gateway error: ${error.message}`);
      }
      return false;
    }
  }
}

// Made with Bob