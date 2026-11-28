import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';
import { HesabPayService } from './gateways/hesabpay.service.js';
import { EPayService } from './gateways/epay.service.js';
import { PlatformConfigModule } from '../platform-config/platform-config.module.js';

/**
 * Payments module.
 * Provides payment gateway integration and fee calculation services.
 * 
 * Exports:
 * - PaymentsService: Main service for payment operations
 * 
 * Dependencies:
 * - PlatformConfigModule: For reading booking_cut_percent config
 * - ConfigModule: For reading gateway API keys from environment
 */
@Module({
  imports: [PlatformConfigModule],
  providers: [PaymentsService, HesabPayService, EPayService],
  exports: [PaymentsService],
})
export class PaymentsModule {}

// Made with Bob
