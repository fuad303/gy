import type { Prisma } from './generated/prisma/client.js';

/**
 * Unit of Work port.
 * Runs a callback inside a single DB transaction.
 * Used as the NestJS DI token — inject this, never the concrete class.
 */
export abstract class UnitOfWork {
  abstract run<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T>;
}
