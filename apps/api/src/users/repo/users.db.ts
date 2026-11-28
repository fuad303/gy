import { Injectable } from '@nestjs/common';
import type { User, UserStatus, Prisma } from '../../generated/prisma/client.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import type { UsersRepo, UpdateProfileDto, UserFilters } from './users.repo.js';

// ─────────────────────────────────────────────────────────────────────────────
// USERS DATABASE IMPLEMENTATION
//
// Prisma-based implementation of UsersRepo interface.
// All methods wrapped in handlePrismaError for consistent error handling.
// No business logic — only database operations.
// ─────────────────────────────────────────────────────────────────────────────

@Injectable()
export class UsersDb implements UsersRepo {
  constructor(private readonly db: DbService) {}

  async findById(id: string): Promise<User | null> {
    try {
      return await this.db.user.findUnique({
        where: { id },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'User' });
    }
  }

  async findByEmail(email: string): Promise<User | null> {
    try {
      return await this.db.user.findUnique({
        where: { email },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'User' });
    }
  }

  async update(id: string, dto: UpdateProfileDto): Promise<User> {
    try {
      return await this.db.user.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name }),
          ...(dto.preferredLanguage !== undefined && { preferredLanguage: dto.preferredLanguage }),
          ...(dto.fcmToken !== undefined && { fcmToken: dto.fcmToken }),
          ...(dto.cityId !== undefined && { cityId: dto.cityId }),
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'User',
        onNotFound: `User with id "${id}" not found`,
      });
    }
  }

  async updateProfileImage(id: string, imageUrl: string): Promise<User> {
    try {
      return await this.db.user.update({
        where: { id },
        data: { image: imageUrl },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'User',
        onNotFound: `User with id "${id}" not found`,
      });
    }
  }

  async setStatus(id: string, status: UserStatus): Promise<User> {
    try {
      return await this.db.user.update({
        where: { id },
        data: { status },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'User',
        onNotFound: `User with id "${id}" not found`,
      });
    }
  }

  async findAll(filters: UserFilters): Promise<User[]> {
    try {
      const where: Prisma.UserWhereInput = {};

      if (filters.role) {
        where.role = filters.role;
      }

      if (filters.status) {
        where.status = filters.status;
      }

      if (filters.search) {
        where.OR = [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { email: { contains: filters.search, mode: 'insensitive' } },
        ];
      }

      return await this.db.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'User' });
    }
  }

  async findPendingClubOwners(): Promise<User[]> {
    try {
      return await this.db.user.findMany({
        where: {
          role: 'CLUB_OWNER',
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'User' });
    }
  }

  async searchByName(query: string): Promise<User[]> {
    try {
      return await this.db.user.findMany({
        where: {
          status: 'ACTIVE',
          name: {
            contains: query,
            mode: 'insensitive',
          },
        },
        take: 20, // Limit results for team invite search
        orderBy: { name: 'asc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'User' });
    }
  }
}

// Made with Bob
