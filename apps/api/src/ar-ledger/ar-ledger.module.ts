import { Module } from '@nestjs/common';
import { ArLedgerService } from './ar-ledger.service.js';
import { ArLedgerDb } from './repo/ar-ledger.db.js';
import { AR_LEDGER_REPO } from './repo/ar-ledger.repo.js';
import { DbModule } from '../db.module.js';

/**
 * ArLedgerModule — Accounts Receivable ledger management.
 *
 * This module tracks money owed to the platform from clubs for in-person bookings.
 * It provides services for creating AR entries, recording payments, and querying balances.
 *
 * Architecture:
 * - Follows the standard repo pattern (interface → DB implementation)
 * - All monetary operations use Prisma.Decimal
 * - Payment recording is atomic via Prisma transactions
 *
 * Exports:
 * - ArLedgerService: for use in bookings module and admin endpoints
 */
@Module({
  imports: [DbModule],
  providers: [
    ArLedgerService,
    {
      provide: AR_LEDGER_REPO,
      useClass: ArLedgerDb,
    },
  ],
  exports: [ArLedgerService],
})
export class ArLedgerModule {}

// Made with Bob