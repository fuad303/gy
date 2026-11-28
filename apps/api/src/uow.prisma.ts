import { Inject, Injectable } from '@nestjs/common';
import { DbService } from './db.service.js';
import type { Prisma } from './generated/prisma/client.js';
import { UnitOfWork } from './unit-of-work.js';

@Injectable()
export class PrismaUnitOfWork extends UnitOfWork {
  constructor(@Inject(DbService) private readonly db: DbService) {
    super();
  }

  run<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.db.$transaction(fn);
  }
}
