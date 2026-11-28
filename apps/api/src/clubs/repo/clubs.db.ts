import { Injectable } from '@nestjs/common';
import { Club, ClubStatus, ClubRegistrationRequest, ClubRegistrationStatus, ClubCutType, BookingApprovalMode, Prisma } from '../../generated/prisma/client.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import { IClubsRepo, ClubRegistrationRequestWithOwner } from './clubs.repo.js';
import { CreateClubDto } from '../dto/create-club.dto.js';
import { UpdateClubDto } from '../dto/update-club.dto.js';
import { CreateRegistrationRequestDto } from '../dto/create-registration-request.dto.js';

@Injectable()
export class ClubsDb implements IClubsRepo {
  constructor(private readonly db: DbService) {}

  async create(ownerId: string, dto: CreateClubDto): Promise<Club> {
    try {
      return await this.db.club.create({
        data: {
          ownerId,
          name: dto.name,
          description: dto.description,
          location: dto.location,
          cityId: dto.cityId,
          googleMapsLink: dto.googleMapsLink,
          status: ClubStatus.PENDING,
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club' });
    }
  }

  async findAll(status?: ClubStatus, search?: string, cityId?: string): Promise<Club[]> {
    try {
      return await this.db.club.findMany({
        where: {
          ...(status && { status }),
          ...(cityId && { cityId }),
          ...(search && {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { location: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }),
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club' });
    }
  }

  async findById(id: string): Promise<Club | null> {
    try {
      return await this.db.club.findUnique({
        where: { id },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club' });
    }
  }

  /**
   * Find the oldest club owned by a user.
   * Uses orderBy to ensure deterministic behavior when owner has multiple clubs.
   * Always returns the same club (oldest by createdAt) for a given owner.
   */
  async findByOwnerId(ownerId: string): Promise<Club | null> {
    try {
      return await this.db.club.findFirst({
        where: { ownerId },
        orderBy: { createdAt: 'asc' }, // Deterministic: always returns oldest club
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club' });
    }
  }

  async findAllByOwnerId(ownerId: string): Promise<Club[]> {
    try {
      return await this.db.club.findMany({
        where: { ownerId },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club' });
    }
  }

  async findApprovedByOwnerId(ownerId: string): Promise<Club[]> {
    try {
      return await this.db.club.findMany({
        where: { ownerId, status: ClubStatus.APPROVED },
        orderBy: { createdAt: 'asc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club' });
    }
  }

  async update(id: string, dto: UpdateClubDto): Promise<Club> {
    try {
      return await this.db.club.update({
        where: { id },
        data: {
          ...(dto.name && { name: dto.name }),
          ...(dto.description && { description: dto.description }),
          ...(dto.location && { location: dto.location }),
          ...(dto.googleMapsLink !== undefined && {
            googleMapsLink: dto.googleMapsLink,
          }),
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club', onNotFound: 'Club not found' });
    }
  }

  async updateStatus(
    id: string,
    status: ClubStatus,
    rejectionReason?: string,
  ): Promise<Club> {
    try {
      return await this.db.club.update({
        where: { id },
        data: {
          status,
          ...(rejectionReason !== undefined && { rejectionReason }),
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club', onNotFound: 'Club not found' });
    }
  }

  async addImages(id: string, urls: string[]): Promise<Club> {
    try {
      return await this.db.club.update({
        where: { id },
        data: {
          images: {
            push: urls,
          },
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club', onNotFound: 'Club not found' });
    }
  }

  async removeImage(id: string, updatedImages: string[]): Promise<Club> {
    try {
      return await this.db.club.update({
        where: { id },
        data: {
          images: updatedImages,
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club', onNotFound: 'Club not found' });
    }
  }

  async getStats(): Promise<{ clubsCount: number; usersCount: number; bookingsCount: number; citiesCount: number }> {
    try {
      const [clubsCount, usersCount, bookingsCount, citiesCount] = await Promise.all([
        this.db.club.count({ where: { status: 'APPROVED' } }),
        this.db.user.count(),
        this.db.booking.count(),
        this.db.city.count({ where: { isActive: true } }),
      ]);

      return {
        clubsCount,
        usersCount,
        bookingsCount,
        citiesCount,
      };
    } catch (error) {
      handlePrismaError(error, { entity: 'Stats' });
    }
  }

  // ── Registration Request methods ────────────────────────────────────────

  async createRegistrationRequest(
    ownerId: string,
    clubNumber: number,
    dto: CreateRegistrationRequestDto,
    feePaid: boolean,
    feeAmountAfn: Prisma.Decimal,
  ): Promise<ClubRegistrationRequest> {
    try {
      return await this.db.clubRegistrationRequest.create({
        data: {
          ownerId,
          clubNumber,
          feePaid,
          feeAmountAfn,
          name: dto.name,
          description: dto.description,
          location: dto.location,
          cityId: dto.cityId,
          googleMapsLink: dto.googleMapsLink,
          status: 'PENDING',
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubRegistrationRequest' });
    }
  }

  async findRegistrationRequestById(id: string): Promise<ClubRegistrationRequest | null> {
    try {
      return await this.db.clubRegistrationRequest.findUnique({ where: { id } });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubRegistrationRequest' });
    }
  }

  async findRegistrationRequestsByOwner(ownerId: string): Promise<ClubRegistrationRequest[]> {
    try {
      return await this.db.clubRegistrationRequest.findMany({
        where: { ownerId },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubRegistrationRequest' });
    }
  }

  async findAllRegistrationRequests(status?: ClubRegistrationStatus): Promise<ClubRegistrationRequestWithOwner[]> {
    try {
      return await this.db.clubRegistrationRequest.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        include: { owner: true },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubRegistrationRequest' });
    }
  }

  async updateRegistrationRequestStatus(
    id: string,
    status: ClubRegistrationStatus,
    reviewedById: string,
    rejectionReason?: string,
  ): Promise<ClubRegistrationRequest> {
    try {
      return await this.db.clubRegistrationRequest.update({
        where: { id },
        data: {
          status,
          reviewedById,
          reviewedAt: new Date(),
          ...(rejectionReason !== undefined && { rejectionReason }),
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'ClubRegistrationRequest', onNotFound: 'Registration request not found' });
    }
  }

  async approveRegistrationAndCreateClub(
    requestId: string,
    ownerId: string,
    clubData: CreateClubDto,
    reviewedById: string,
    registrationFeeRequired: boolean,
    registrationFeeAfn: Prisma.Decimal,
  ): Promise<Club> {
    try {
      // Use transaction to ensure atomicity
      return await this.db.$transaction(async (tx) => {
        // Create club with APPROVED status and default revenue config
        const club = await tx.club.create({
          data: {
            ownerId,
            name: clubData.name,
            description: clubData.description,
            location: clubData.location,
            googleMapsLink: clubData.googleMapsLink,
            cityId: clubData.cityId,
            status: ClubStatus.APPROVED, // Create as APPROVED directly
            images: [],
            // Default revenue config - admin can change later via updateClubCut
            cutType: 'PERCENTAGE',
            cutValue: new Prisma.Decimal(0),
            cutActive: false,
            bookingApprovalMode: 'AUTO',
          },
        });

        // Update registration request status with fee info
        await tx.clubRegistrationRequest.update({
          where: { id: requestId },
          data: {
            status: ClubRegistrationStatus.APPROVED,
            reviewedById,
            reviewedAt: new Date(),
            feeAmountAfn: registrationFeeAfn,
            feePaid: !registrationFeeRequired, // If no fee required, mark as paid
          },
        });

        return club;
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'Club',
        onNotFound: 'Registration request not found',
      });
    }
  }

  async updateClubCut(
    clubId: string,
    cutType?: ClubCutType,
    cutValue?: Prisma.Decimal,
    cutActive?: boolean,
    bookingApprovalMode?: BookingApprovalMode,
  ): Promise<Club> {
    try {
      return await this.db.club.update({
        where: { id: clubId },
        data: {
          ...(cutType !== undefined && { cutType }),
          ...(cutValue !== undefined && { cutValue }),
          ...(cutActive !== undefined && { cutActive }),
          ...(bookingApprovalMode !== undefined && { bookingApprovalMode }),
        },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club', onNotFound: 'Club not found' });
    }
  }

  async countApprovedClubsByOwner(ownerId: string): Promise<number> {
    try {
      return await this.db.club.count({
        where: { ownerId, status: 'APPROVED' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'Club' });
    }
  }
}

// Made with Bob
