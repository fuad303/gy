import { Injectable } from '@nestjs/common';
import type { Team, TeamMember } from '../../generated/prisma/client.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import type {
  TeamsRepo,
  TeamWithRelations,
  TeamMemberWithUser,
} from './teams.repo.js';
import type { CreateTeamDto } from '../dto/create-team.dto.js';
import type { UpdateTeamDto } from '../dto/update-team.dto.js';

/**
 * TeamsDb — Prisma implementation of TeamsRepo.
 * 
 * All methods wrap Prisma calls with handlePrismaError.
 * No business logic — only database operations.
 */
@Injectable()
export class TeamsDb implements TeamsRepo {
  constructor(private readonly db: DbService) {}

  async create(createdById: string, dto: CreateTeamDto): Promise<Team> {
    try {
      return await this.db.team.create({
        data: {
          name: dto.name,
          createdById,
          cityId: dto.cityId,
          status: 'ACTIVE',
          availability: 'UNAVAILABLE',
          creationFeePaid: false, // Set by service if fee was charged
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Team' });
    }
  }

  async findById(id: string): Promise<TeamWithRelations | null> {
    try {
      return (await this.db.team.findUnique({
        where: { id },
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          city: {
            select: {
              id: true,
              nameFa: true,
              namePs: true,
            },
          },
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true,
                },
              },
            },
          },
        },
      })) as unknown as TeamWithRelations | null;
    } catch (error) {
      handlePrismaError(error, { entity: 'Team' });
    }
  }

  async findByMemberId(userId: string): Promise<TeamWithRelations[]> {
    try {
      return (await this.db.team.findMany({
        where: {
          members: {
            some: {
              userId,
            },
          },
        },
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          city: {
            select: {
              id: true,
              nameFa: true,
              namePs: true,
            },
          },
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      })) as unknown as TeamWithRelations[];
    } catch (error) {
      handlePrismaError(error, { entity: 'Team' });
    }
  }

  async findAvailableExcluding(
    excludeTeamId?: string,
  ): Promise<TeamWithRelations[]> {
    try {
      return (await this.db.team.findMany({
        where: {
          ...(excludeTeamId && {
            id: {
              not: excludeTeamId,
            },
          }),
          status: 'ACTIVE',
          availability: 'AVAILABLE',
        },
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          city: {
            select: {
              id: true,
              nameFa: true,
              namePs: true,
            },
          },
          members: {
            where: {
              status: 'ACCEPTED', // Only show accepted members in matchmaking
            },
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      })) as unknown as TeamWithRelations[];
    } catch (error) {
      handlePrismaError(error, { entity: 'Team' });
    }
  }

  async update(id: string, dto: UpdateTeamDto): Promise<Team> {
    try {
      return await this.db.team.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name }),
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Team',
        onNotFound: `Team with ID ${id} not found`,
      });
    }
  }

  async addImages(id: string, urls: string[]): Promise<Team> {
    try {
      return await this.db.team.update({
        where: { id },
        data: {
          images: {
            push: urls,
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Team',
        onNotFound: `Team with ID ${id} not found`,
      });
    }
  }

  async setAvailability(
    id: string,
    availability: 'AVAILABLE' | 'UNAVAILABLE',
  ): Promise<Team> {
    try {
      return await this.db.team.update({
        where: { id },
        data: { availability },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Team',
        onNotFound: `Team with ID ${id} not found`,
      });
    }
  }

  async setStatus(id: string, status: 'ACTIVE' | 'BLOCKED'): Promise<Team> {
    try {
      return await this.db.team.update({
        where: { id },
        data: { status },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Team',
        onNotFound: `Team with ID ${id} not found`,
      });
    }
  }

  async findAll(): Promise<TeamWithRelations[]> {
    try {
      return (await this.db.team.findMany({
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          city: {
            select: {
              id: true,
              nameFa: true,
              namePs: true,
            },
          },
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      })) as unknown as TeamWithRelations[];
    } catch (error) {
      handlePrismaError(error, { entity: 'Team' });
    }
  }

  // ── Team Membership Methods ────────────────────────────────────────────────

  async addMember(teamId: string, userId: string): Promise<TeamMember> {
    try {
      return await this.db.teamMember.create({
        data: {
          teamId,
          userId,
          status: 'PENDING',
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'TeamMember',
        onConflict: 'User is already a member of this team',
      });
    }
  }

  async updateMemberStatus(
    teamId: string,
    userId: string,
    status: 'PENDING' | 'ACCEPTED' | 'REJECTED',
    joinedAt?: Date,
  ): Promise<TeamMember> {
    try {
      return await this.db.teamMember.update({
        where: {
          teamId_userId: {
            teamId,
            userId,
          },
        },
        data: {
          status,
          ...(joinedAt !== undefined && { joinedAt }),
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'TeamMember',
        onNotFound: 'Team membership not found',
      });
    }
  }

  async findMembers(teamId: string): Promise<TeamMemberWithUser[]> {
    try {
      return (await this.db.teamMember.findMany({
        where: { teamId },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      })) as unknown as TeamMemberWithUser[];
    } catch (error) {
      handlePrismaError(error, { entity: 'TeamMember' });
    }
  }

  async findMembership(
    teamId: string,
    userId: string,
  ): Promise<TeamMember | null> {
    try {
      return await this.db.teamMember.findUnique({
        where: {
          teamId_userId: {
            teamId,
            userId,
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'TeamMember' });
    }
  }

  async isMember(teamId: string, userId: string): Promise<boolean> {
    try {
      const count = await this.db.teamMember.count({
        where: {
          teamId,
          userId,
          status: 'ACCEPTED',
        },
      });
      return count > 0;
    } catch (error) {
      handlePrismaError(error, { entity: 'TeamMember' });
    }
  }

  async removeMember(teamId: string, userId: string): Promise<void> {
    try {
      await this.db.teamMember.delete({
        where: {
          teamId_userId: {
            teamId,
            userId,
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'TeamMember',
        onNotFound: 'Team membership not found',
      });
    }
  }
}

// Made with Bob