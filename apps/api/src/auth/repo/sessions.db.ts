import { Injectable } from '@nestjs/common';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import type { SessionsRepo } from './sessions.repo.js';

/**
 * SessionsDb — Prisma implementation of SessionsRepo.
 * 
 * Handles all session database operations.
 * No business logic — only Prisma calls and error handling.
 */
@Injectable()
export class SessionsDb implements SessionsRepo {
  constructor(private readonly db: DbService) {}

  /**
   * Delete all sessions for a user.
   * Used for admin force logout operations.
   */
  async deleteAllByUserId(userId: string): Promise<number> {
    try {
      const result = await this.db.session.deleteMany({
        where: { userId },
      });
      return result.count;
    } catch (error) {
      handlePrismaError(error, { entity: 'Session' });
    }
  }
}

// Made with Bob
