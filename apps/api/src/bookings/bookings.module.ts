import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { BookingsDb } from './repo/bookings.db.js';
import { BOOKINGS_REPO } from './repo/bookings.repo.js';
import { SlotsModule } from '../slots/slots.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { ClubsModule } from '../clubs/clubs.module.js';
import { FeeCalculatorModule } from '../fee-calculator/fee-calculator.module.js';
import { ArLedgerModule } from '../ar-ledger/ar-ledger.module.js';

/**
 * Bookings module — Revenue Model v2.
 *
 * Dependencies:
 * - ConfigModule: for API_BASE_URL used to build payment callback URL
 * - SlotsModule: for slot locking/unlocking
 * - PaymentsModule: for payment initiation and verification
 * - ClubsModule: for club ownership verification in getClubBookings
 * - FeeCalculatorModule: for calculating club cut and user fees
 * - ArLedgerModule: for creating AR entries on in-person bookings
 *
 * Exports:
 * - BookingsService: for use by other modules (e.g., admin stats)
 */
@Module({
  imports: [
    ConfigModule,
    SlotsModule,
    PaymentsModule,
    ClubsModule,
    FeeCalculatorModule,
    ArLedgerModule,
  ],
  controllers: [BookingsController],
  providers: [
    BookingsService,
    {
      provide: BOOKINGS_REPO,
      useClass: BookingsDb,
    },
  ],
  exports: [BookingsService],
})
export class BookingsModule {}

// Made with Bob
