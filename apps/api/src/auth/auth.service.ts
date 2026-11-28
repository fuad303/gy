import { Injectable, Inject } from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import type { IncomingHttpHeaders } from 'http';
import type { SessionsRepo } from './repo/sessions.repo.js';
import { SESSIONS_REPO } from './repo/sessions.repo.js';
import { AUTH_INSTANCE } from './auth.tokens.js';
import type { Auth } from './auth.config.js';

@Injectable()
export class AuthService {
  constructor(
    @Inject(SESSIONS_REPO) private readonly sessionsRepo: SessionsRepo,
    @Inject(AUTH_INSTANCE) private readonly auth: Auth,
  ) {}

  /**
   * Get the full session for a request.
   * Used internally by AuthGuard.
   */
  async getSession(headers: IncomingHttpHeaders) {
    return this.auth.api.getSession({ headers: fromNodeHeaders(headers) });
  }

  /**
   * Revoke all sessions for a user (admin: force logout).
   * Deletes all session records from the database via the repo.
   */
  async revokeAllSessions(userId: string) {
    const deletedCount = await this.sessionsRepo.deleteAllByUserId(userId);
    return { deletedCount };
  }
}

// Made with Bob
