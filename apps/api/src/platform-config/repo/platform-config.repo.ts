import type { PlatformConfig } from '../../generated/prisma/index.js';

/**
 * PlatformConfigRepo — Repository interface for platform configuration operations.
 * 
 * This interface defines the contract for platform config data access.
 * The implementation (PlatformConfigDb) handles the actual Prisma calls.
 */
export interface PlatformConfigRepo {
  /**
   * Find all platform configuration entries.
   */
  findAll(): Promise<PlatformConfig[]>;

  /**
   * Find a specific configuration by key.
   */
  findByKey(key: string): Promise<PlatformConfig | null>;

  /**
   * Upsert a configuration entry.
   * Creates if doesn't exist, updates if it does.
   */
  upsert(
    key: string,
    value: string,
    isActive: boolean,
    updatedById: string,
  ): Promise<PlatformConfig>;
}

export const PLATFORM_CONFIG_REPO = 'PLATFORM_CONFIG_REPO';

// Made with Bob
