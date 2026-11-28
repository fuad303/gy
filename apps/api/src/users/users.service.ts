import { Injectable, ForbiddenException, Inject } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { User } from '../generated/prisma/client.js';
import type { UsersRepo } from './repo/users.repo.js';
import { USERS_REPO } from './repo/users.repo.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { QueryUsersDto } from './dto/query-users.dto.js';
import { PlatformConfigService } from '../platform-config/platform-config.service.js';
import { CitiesService } from '../cities/cities.service.js';
import type { IStorageService } from '../storage/storage.interface.js';
import { STORAGE_SERVICE } from '../storage/storage.interface.js';
import { assertFound, assertUserActive } from '../utils/status.helper.js';
import { assertValidImageFile } from '../utils/image.helper.js';
import type { AuthenticatedUser } from '../auth/guards/auth.guard.js';

// ─────────────────────────────────────────────────────────────────────────────
// USERS SERVICE
//
// Business logic for user profile management and admin operations.
// Uses PlatformConfigService to check image upload toggle.
// Uses IStorageService for profile image uploads.
// Uses CitiesService to validate city when updating profile.
// Emits events for user.blocked and user.unblocked (for notifications).
// ─────────────────────────────────────────────────────────────────────────────

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB

@Injectable()
export class UsersService {
  constructor(
    @Inject(USERS_REPO) private readonly repo: UsersRepo,
    private readonly platformConfig: PlatformConfigService,
    private readonly citiesService: CitiesService,
    @Inject(STORAGE_SERVICE) private readonly storage: IStorageService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Get the authenticated user's profile.
   * Throws NotFoundException if user doesn't exist.
   */
  async getMe(userId: string): Promise<User> {
    const user = await this.repo.findById(userId);
    assertFound(user, 'User', userId);
    return user;
  }

  /**
   * Update the authenticated user's profile.
   * Only updates provided fields (name, preferredLanguage, fcmToken, cityId).
   * Validates city is active if cityId is provided.
   */
  async updateMe(userId: string, dto: UpdateProfileDto): Promise<User> {
    const user = await this.repo.findById(userId);
    assertFound(user, 'User', userId);
    assertUserActive(user);

    // Validate city if provided
    if (dto.cityId) {
      await this.citiesService.assertCityActive(dto.cityId);
    }

    return this.repo.update(userId, dto);
  }

  /**
   * Upload a profile image for the authenticated user.
   * Checks platform config toggle before allowing upload.
   * Validates file type (jpg/png/webp) and size (max 5MB).
   */
  async uploadProfileImage(userId: string, file: Express.Multer.File): Promise<User> {
    // Check if profile image upload is enabled
    const isEnabled = await this.platformConfig.isActive('user_profile_image_upload');
    if (!isEnabled) {
      throw new ForbiddenException('Profile image upload is currently disabled');
    }

    const user = await this.repo.findById(userId);
    assertFound(user, 'User', userId);
    assertUserActive(user);

    // Validate file
    assertValidImageFile(file, MAX_IMAGE_SIZE);

    // Upload to storage
    const imageUrl = await this.storage.upload(file, 'profiles');

    // Update user profile
    return this.repo.updateProfileImage(userId, imageUrl);
  }

  /**
   * Search users by name for team invite functionality.
   * Returns ACTIVE users only, case-insensitive search.
   */
  async searchByName(query: string): Promise<User[]> {
    return this.repo.searchByName(query);
  }

  /**
   * Admin: Block a user account.
   * Sets status to BLOCKED and emits user.blocked event.
   */
  async blockUser(targetId: string, adminUser: AuthenticatedUser): Promise<User> {
    const user = await this.repo.findById(targetId);
    assertFound(user, 'User', targetId);

    if (user.status === 'BLOCKED') {
      return user; // Already blocked, no-op
    }

    const updated = await this.repo.setStatus(targetId, 'BLOCKED');

    // Emit event for notifications
    this.eventEmitter.emit('user.blocked', {
      userId: targetId,
      userName: user.name,
      blockedBy: adminUser.id,
      blockedByName: adminUser.name,
    });

    return updated;
  }

  /**
   * Admin: Unblock a user account.
   * Sets status to ACTIVE and emits user.unblocked event.
   * Only operates on BLOCKED users; other statuses are no-op.
   */
  async unblockUser(targetId: string, adminUser: AuthenticatedUser): Promise<User> {
    const user = await this.repo.findById(targetId);
    assertFound(user, 'User', targetId);

    if (user.status !== 'BLOCKED') {
      return user; // Not blocked, no-op (handles ACTIVE, PENDING_VERIFICATION, PENDING_APPROVAL)
    }

    const updated = await this.repo.setStatus(targetId, 'ACTIVE');

    // Emit event for notifications
    this.eventEmitter.emit('user.unblocked', {
      userId: targetId,
      userName: user.name,
      unblockedBy: adminUser.id,
      unblockedByName: adminUser.name,
    });

    return updated;
  }

  /**
   * Admin: Get all users with optional filters.
   * Supports filtering by role, status, and text search.
   */
  async findAll(filters: QueryUsersDto): Promise<User[]> {
    return this.repo.findAll(filters);
  }

  /**
   * Admin: Get all club owners.
   * Used for club owner management dashboard.
   */
  async findPendingClubOwners(): Promise<User[]> {
    return this.repo.findPendingClubOwners();
  }
}

// Made with Bob
