import { Injectable } from '@nestjs/common';
import type { MatchRequest } from '../../generated/prisma/client.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import type { MatchmakingRepo } from './matchmaking.repo.js';

/**
 * MatchmakingDb — Prisma implementation of MatchmakingRepo.
 * 
 * All methods wrap Prisma calls with handlePrismaError.
 * No business logic — only database operations.
 */
@Injectable()
export class MatchmakingDb implements MatchmakingRepo {
  constructor(private readonly db: DbService) {}

  async create(requestingTeamId: string, targetTeamId: string): Promise<MatchRequest> {
    try {
      return await this.db.matchRequest.create({
        data: {
          requestingTeamId,
          targetTeamId,
          status: 'PENDING',
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'MatchRequest' });
    }
  }

  async findById(id: string): Promise<MatchRequest | null> {
    try {
      return await this.db.matchRequest.findUnique({
        where: { id },
        include: {
          requestingTeam: true,
          targetTeam: true,
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'MatchRequest' });
    }
  }

  async findByTeam(teamId: string): Promise<MatchRequest[]> {
    try {
      return await this.db.matchRequest.findMany({
        where: {
          OR: [
            { requestingTeamId: teamId },
            { targetTeamId: teamId },
          ],
        },
        include: {
          requestingTeam: true,
          targetTeam: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'MatchRequest' });
    }
  }

  async findByTeams(teamIds: string[]): Promise<MatchRequest[]> {
    try {
      return await this.db.matchRequest.findMany({
        where: {
          OR: [
            { requestingTeamId: { in: teamIds } },
            { targetTeamId: { in: teamIds } },
          ],
        },
        include: {
          requestingTeam: true,
          targetTeam: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'MatchRequest' });
    }
  }

  async setStatus(
    id: string,
    status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED',
  ): Promise<MatchRequest> {
    try {
      return await this.db.matchRequest.update({
        where: { id },
        data: { status },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'MatchRequest',
        onNotFound: `Match request with ID ${id} not found`,
      });
    }
  }

  async findPendingByTeams(teamIds: string[]): Promise<MatchRequest[]> {
    try {
      return await this.db.matchRequest.findMany({
        where: {
          status: 'PENDING',
          OR: [
            { requestingTeamId: { in: teamIds } },
            { targetTeamId: { in: teamIds } },
          ],
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'MatchRequest' });
    }
  }

  async findAll(): Promise<MatchRequest[]> {
    try {
      return await this.db.matchRequest.findMany({
        include: {
          requestingTeam: true,
          targetTeam: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'MatchRequest' });
    }
  }
}

// Made with Bob