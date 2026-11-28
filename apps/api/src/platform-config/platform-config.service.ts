import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Redis } from 'ioredis';
import type { PlatformConfig } from '../generated/prisma/index.js';
import type { PlatformConfigRepo } from './repo/platform-config.repo.js';
import { PLATFORM_CONFIG_REPO } from './repo/platform-config.repo.js';

/**
 * PlatformConfigService — Business logic for platform configuration (Revenue Model v2).
 *
 * Implements Redis caching with 60-second TTL for config values.
 * Cache key format: `config:{key}`
 *
 * All fee/toggle checks in other modules should call this service.
 *
 * Revenue Model v2 Config Keys:
 * - user_fee_type: PERCENTAGE | FLAT
 * - user_fee_value: decimal string (e.g., "5" for 5% or 5 AFN)
 * - user_fee_active: boolean
 * - online_payment_active: boolean
 * - subscription_price_afn: decimal string (e.g., "500")
 * - subscriptions_active: boolean
 * - team_creation_fee_afn: decimal string (e.g., "200")
 * - team_creation_fee_active: boolean
 * - matchmaking_fee_afn: decimal string (e.g., "100")
 * - matchmaking_fee_active: boolean
 */
@Injectable()
export class PlatformConfigService {
  private readonly CACHE_TTL = 60; // seconds
  private readonly CACHE_PREFIX = 'config:';

  constructor(
    @Inject(PLATFORM_CONFIG_REPO)
    private readonly repo: PlatformConfigRepo,
    @Inject('REDIS')
    private readonly redis: Redis,
  ) {}

  /**
   * Get a configuration value by key.
   * Checks Redis cache first, falls back to database.
   * Caches the result for 60 seconds.
   */
  async get(key: string): Promise<PlatformConfig | null> {
    const cacheKey = `${this.CACHE_PREFIX}${key}`;

    // Try cache first
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as PlatformConfig;
    }

    // Cache miss - fetch from DB
    const config = await this.repo.findByKey(key);
    if (config) {
      // Cache for 60 seconds
      await this.redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(config));
    }

    return config;
  }

  /**
   * Check if a configuration key is active.
   * Returns false if key doesn't exist.
   */
  async isActive(key: string): Promise<boolean> {
    const config = await this.get(key);
    return config?.isActive ?? false;
  }

  /**
   * Get the value of a configuration key.
   * Throws NotFoundException if key doesn't exist.
   */
  async getValue(key: string): Promise<string> {
    const config = await this.get(key);
    if (!config) {
      throw new NotFoundException(`Configuration key '${key}' not found`);
    }
    return config.value;
  }

  /**
   * Get all configuration entries.
   * Does not use cache - always fetches from database.
   */
  async getAll(): Promise<PlatformConfig[]> {
    return this.repo.findAll();
  }

  /**
   * Update or create a configuration entry.
   * Invalidates the cache for this key.
   * 
   * @param key - Configuration key
   * @param value - New value (optional, keeps existing if not provided)
   * @param isActive - Active status (optional, keeps existing if not provided)
   * @param updatedById - ID of the user making the change
   */
  async set(
    key: string,
    value: string | undefined,
    isActive: boolean | undefined,
    updatedById: string,
  ): Promise<PlatformConfig> {
    // Get current config to merge with updates
    const current = await this.repo.findByKey(key);
    
    const finalValue = value ?? current?.value ?? '';
    const finalIsActive = isActive ?? current?.isActive ?? false;

    const updated = await this.repo.upsert(key, finalValue, finalIsActive, updatedById);

    // Invalidate cache
    const cacheKey = `${this.CACHE_PREFIX}${key}`;
    await this.redis.del(cacheKey);

    return updated;
  }
}

// Made with Bob
