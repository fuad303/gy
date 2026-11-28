import { Global, Module } from '@nestjs/common';
import { DbService } from './db.service.js';
import { UnitOfWork } from './unit-of-work.js';
import { PrismaUnitOfWork } from './uow.prisma.js';

/**
 * DbModule — Global database service and transaction provider.
 *
 * Marked as @Global() so DbService and UnitOfWork can be injected
 * anywhere without importing this module explicitly in every feature module.
 *
 * Provides:
 * - DbService: Prisma client for direct database access
 * - UnitOfWork: Transaction abstraction for multi-table atomic operations
 *
 * This prevents the anti-pattern of re-declaring DbService or UnitOfWork
 * in every feature module's providers array.
 */
@Global()
@Module({
  providers: [
    DbService,
    {
      provide: UnitOfWork,
      useClass: PrismaUnitOfWork,
    },
  ],
  exports: [DbService, UnitOfWork],
})
export class DbModule {}

// Made with Bob
