import type { User, Role, UserStatus, Language } from '../../generated/prisma/client.js';

// ─────────────────────────────────────────────────────────────────────────────
// USERS REPOSITORY INTERFACE
//
// Contract for all user data access operations.
// Implementation: users.db.ts (Prisma)
// Uses string token pattern consistent with AuthRepo and PlatformConfigRepo.
// ─────────────────────────────────────────────────────────────────────────────

export const USERS_REPO = 'USERS_REPO';

export interface UpdateProfileDto {
  name?: string;
  preferredLanguage?: Language;
  fcmToken?: string;
  cityId?: string;
}

export interface UserFilters {
  role?: Role;
  status?: UserStatus;
  search?: string;
}

export interface UsersRepo {
  /**
   * Find a user by their database UUID.
   * Returns null if not found.
   */
  findById(id: string): Promise<User | null>;

  /**
   * Find a user by their email address.
   * Returns null if not found.
   */
  findByEmail(email: string): Promise<User | null>;

  /**
   * Update user profile fields (name, language, FCM token).
   * Throws NotFoundException if user doesn't exist.
   */
  update(id: string, dto: UpdateProfileDto): Promise<User>;

  /**
   * Update user's profile image URL.
   * Throws NotFoundException if user doesn't exist.
   */
  updateProfileImage(id: string, imageUrl: string): Promise<User>;

  /**
   * Set user status (ACTIVE, BLOCKED).
   * Used by admin to block/unblock users.
   * Throws NotFoundException if user doesn't exist.
   */
  setStatus(id: string, status: UserStatus): Promise<User>;

  /**
   * Find all users with optional filters.
   * Admin-only operation for user management.
   * Supports filtering by role, status, and text search on name/email.
   */
  findAll(filters: UserFilters): Promise<User[]>;

  /**
   * Find all users with CLUB_OWNER role.
   * Admin-only operation for club owner management.
   */
  findPendingClubOwners(): Promise<User[]>;

  /**
   * Search users by name for team invite functionality.
   * Returns users matching the search query (case-insensitive).
   * Limited to ACTIVE users only.
   */
  searchByName(query: string): Promise<User[]>;
}

// Made with Bob
