/**
 * SessionsRepo — Interface for session data access.
 * 
 * Defines the contract for session operations.
 * Implementation: sessions.db.ts
 */

export const SESSIONS_REPO = Symbol('SESSIONS_REPO');

export interface SessionsRepo {
  /**
   * Delete all sessions for a user.
   * Used for admin force logout operations.
   * 
   * @param userId - The user ID whose sessions should be deleted
   * @returns The number of sessions deleted
   */
  deleteAllByUserId(userId: string): Promise<number>;
}

// Made with Bob
