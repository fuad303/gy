import { Injectable } from '@nestjs/common';
import type { PlatformConfig } from '../../generated/prisma/index.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import type { PlatformConfigRepo } from './platform-config.repo.js';

/**
 * PlatformConfigDb — Prisma implementation of PlatformConfigRepo.
 * 
 * Contains ONLY database calls wrapped in handlePrismaError.
 * No business logic, no validations, no calculations.
 */
@Injectable()
export class PlatformConfigDb implements PlatformConfigRepo {
  constructor(private readonly db: DbService) {}

  async findAll(): Promise<PlatformConfig[]> {
    try {
      return await this.db.platformConfig.findMany({
        orderBy: { key: 'asc' },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'PlatformConfig',
      });
    }
  }

  async findByKey(key: string): Promise<PlatformConfig | null> {
    try {
      return await this.db.platformConfig.findUnique({
        where: { key },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'PlatformConfig',
        onNotFound: `Configuration key '${key}' not found`,
      });
    }
  }

  async upsert(
    key: string,
    value: string,
    isActive: boolean,
    updatedById: string,
  ): Promise<PlatformConfig> {
    try {
      return await this.db.platformConfig.upsert({
        where: { key },
        update: {
          value,
          isActive,
          updatedById,
          updatedAt: new Date(),
        },
        create: {
          key,
          value,
          isActive,
          updatedById,
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'PlatformConfig',
        onConflict: `Configuration key '${key}' already exists`,
      });
    }
  }
}

// Made with Bob
