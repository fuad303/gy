import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Club, ClubRegistrationRequest } from '../generated/prisma/client.js';
import type { IClubsRepo } from './repo/clubs.repo.js';
import { CLUBS_REPO } from './repo/clubs.repo.js';
import type { IStorageService } from '../storage/storage.interface.js';
import { STORAGE_SERVICE } from '../storage/storage.interface.js';
import { CreateClubDto } from './dto/create-club.dto.js';
import { CreateRegistrationRequestDto } from './dto/create-registration-request.dto.js';
import { RejectRegistrationRequestDto } from './dto/reject-registration-request.dto.js';
import { UpdateClubDto } from './dto/update-club.dto.js';
import { ApproveRegistrationDto } from './dto/approve-registration.dto.js';
import { UpdateClubCutDto } from './dto/update-club-cut.dto.js';
import { RecordArPaymentDto } from './dto/record-ar-payment.dto.js';
import { ClubStatus, ClubRegistrationStatus } from '../generated/prisma/client.js';
import { assertFound } from '../utils/status.helper.js';
import { assertOwnership } from '../utils/ownership.helper.js';
import { assertImageLimit, removeImage as removeImageHelper } from '../utils/image.helper.js';
import { CitiesService } from '../cities/cities.service.js';
import { PlatformConfigService } from '../platform-config/platform-config.service.js';
import { ArLedgerService } from '../ar-ledger/ar-ledger.service.js';
import { toDecimal } from '../utils/money.helper.js';

@Injectable()
export class ClubsService {
  constructor(
    @Inject(CLUBS_REPO) private readonly clubsRepo: IClubsRepo,
    @Inject(STORAGE_SERVICE) private readonly storageService: IStorageService,
    private readonly eventEmitter: EventEmitter2,
    private readonly citiesService: CitiesService,
    private readonly platformConfigService: PlatformConfigService,
    private readonly arLedgerService: ArLedgerService,
  ) {}

  /**
   * Submit a club registration request.
   * - Validates city is active
   * - Checks if user already has approved clubs (2nd+ clubs may require fee)
   * - Creates registration request in PENDING status
   * - Emits event for admin notification
   *
   * TODO: Implement payment flow for club registration fees (2nd+ clubs).
   * Currently, the fee check is disabled because there's no payment mechanism
   * to set feePaid = true. When implementing:
   * 1. Add POST /clubs/registration-requests/:id/pay endpoint
   * 2. Integrate with PaymentsService
   * 3. Update feePaid after successful payment
   * 4. Re-enable the fee check below
   */
  async submitRegistrationRequest(
    ownerId: string,
    dto: CreateRegistrationRequestDto,
  ): Promise<ClubRegistrationRequest> {
    // Validate city is active
    await this.citiesService.assertCityActive(dto.cityId);

    // Count approved clubs owned by this user
    const approvedClubsCount = await this.clubsRepo.countApprovedClubsByOwner(ownerId);

    // Determine club number (1-based)
    const clubNumber = approvedClubsCount + 1;

    // Check if fee is required (2nd+ clubs)
    let feeAmountAfn = toDecimal(0);
    let feePaid = false;
    
    // TODO: Re-enable this check after implementing payment flow
    // if (clubNumber > 1) {
    //   const feeActive = await this.platformConfigService.isActive('club_registration_fee_active');
    //   if (feeActive) {
    //     const feeValue = await this.platformConfigService.getValue('club_registration_fee_afn');
    //     feeAmountAfn = toDecimal(feeValue);
    //     if (!feePaid) {
    //       throw new BadRequestException(
    //         `Registration fee of ${feeValue} AFN is required for additional clubs. Please complete payment before submitting.`
    //       );
    //     }
    //   }
    // }

    // Create registration request
    const request = await this.clubsRepo.createRegistrationRequest(
      ownerId,
      clubNumber,
      dto,
      feePaid,
      feeAmountAfn,
    );

    // Emit event for admin notification
    this.eventEmitter.emit('club.registration.requested', {
      requestId: request.id,
      ownerId: request.ownerId,
      clubName: request.name,
      cityId: request.cityId,
      feeAmountAfn: request.feeAmountAfn.toString(),
    });

    return request;
  }

  /**
   * Get all registration requests for the authenticated user.
   */
  async getMyRegistrationRequests(ownerId: string): Promise<ClubRegistrationRequest[]> {
    return this.clubsRepo.findRegistrationRequestsByOwner(ownerId);
  }

  /**
   * Admin: Get all registration requests with optional status filter.
   */
  async getAllRegistrationRequests(status?: ClubRegistrationStatus): Promise<ClubRegistrationRequest[]> {
    return this.clubsRepo.findAllRegistrationRequests(status);
  }

  /**
   * Admin: Approve a registration request and create the actual Club.
   * - Validates request exists and is PENDING
   * - Admin decides if registration fee is required and sets amount
   * - If no fee required: creates Club immediately
   * - If fee required: creates Club but owner must pay before activation
   * - Updates request status to APPROVED
   * - Emits approval event
   */
  async approveRegistration(
    requestId: string,
    adminId: string,
    dto: ApproveRegistrationDto,
  ): Promise<Club> {
    const request = await this.clubsRepo.findRegistrationRequestById(requestId);
    assertFound(request, 'ClubRegistrationRequest', requestId);

    if (request.status !== ClubRegistrationStatus.PENDING) {
      throw new BadRequestException('Only PENDING requests can be approved');
    }

    // Validate fee amount if required
    if (dto.registrationFeeRequired && (!dto.registrationFeeAfn || dto.registrationFeeAfn <= 0)) {
      throw new BadRequestException('Registration fee amount must be greater than 0 when fee is required');
    }

    const feeAmountAfn = dto.registrationFeeRequired ? toDecimal(dto.registrationFeeAfn!) : toDecimal(0);

    // Create club and update request status atomically
    const club = await this.clubsRepo.approveRegistrationAndCreateClub(
      requestId,
      request.ownerId,
      {
        name: request.name,
        description: request.description,
        location: request.location,
        googleMapsLink: request.googleMapsLink ?? undefined,
        cityId: request.cityId,
      },
      adminId,
      dto.registrationFeeRequired,
      feeAmountAfn,
    );

    // Emit approval event
    this.eventEmitter.emit('club.registration.approved', {
      requestId: request.id,
      clubId: club.id,
      ownerId: club.ownerId,
      clubName: club.name,
      adminId,
      registrationFeeRequired: dto.registrationFeeRequired,
      registrationFeeAfn: feeAmountAfn.toString(),
    });

    return club;
  }

  /**
   * Admin: Reject a registration request with a reason.
   * - Validates request exists and is PENDING
   * - Updates request status to REJECTED with reason
   * - Emits rejection event
   */
  async rejectRegistration(
    requestId: string,
    adminId: string,
    dto: RejectRegistrationRequestDto,
  ): Promise<ClubRegistrationRequest> {
    const request = await this.clubsRepo.findRegistrationRequestById(requestId);
    assertFound(request, 'ClubRegistrationRequest', requestId);

    if (request.status !== ClubRegistrationStatus.PENDING) {
      throw new BadRequestException('Only PENDING requests can be rejected');
    }

    // Update request status to REJECTED
    const updatedRequest = await this.clubsRepo.updateRegistrationRequestStatus(
      requestId,
      ClubRegistrationStatus.REJECTED,
      adminId,
      dto.reason,
    );

    // Emit rejection event
    this.eventEmitter.emit('club.registration.rejected', {
      requestId: updatedRequest.id,
      ownerId: updatedRequest.ownerId,
      clubName: updatedRequest.name,
      reason: dto.reason,
      adminId,
    });

    return updatedRequest;
  }

  async getApproved(search?: string, cityId?: string): Promise<Club[]> {
    return this.clubsRepo.findAll(ClubStatus.APPROVED, search, cityId);
  }

  async getById(id: string): Promise<Club> {
    const club = await this.clubsRepo.findById(id);
    assertFound(club, 'Club', id);
    return club;
  }

  /**
   * Get the club owned by the authenticated user.
   *
   * BEHAVIOR: Returns the OLDEST club (by createdAt) if owner has multiple clubs.
   * This is deterministic - the same club is always returned for a given owner.
   * The multi-club registration flow (submitRegistrationRequest) supports 2+ clubs,
   * but this method and all slot/image operations only work with the oldest club.
   *
   * LIMITATION: Multi-club owners can only manage their first (oldest) club.
   *
   * TODO: Implement multi-club support:
   * 1. Change return type to Promise<Club[]>
   * 2. Update all callers to handle multiple clubs or accept a clubId parameter
   * 3. Add club selector UI in dashboard
   * 4. Update slots/images endpoints to require explicit clubId
   *
   * Until then, owners with 2+ approved clubs can only manage their oldest one.
   */
  async getMyClub(ownerId: string): Promise<Club> {
    const club = await this.clubsRepo.findByOwnerId(ownerId);
    assertFound(club, 'Club');
    return club;
  }

  /**
   * Get all clubs owned by the authenticated user.
   * Returns all clubs regardless of status (PENDING, APPROVED, REJECTED, BLOCKED).
   * Ordered by creation date (newest first).
   */
  async getMyClubs(ownerId: string): Promise<Club[]> {
    return this.clubsRepo.findAllByOwnerId(ownerId);
  }

  async update(clubId: string, ownerId: string, dto: UpdateClubDto): Promise<Club> {
    const club = await this.getById(clubId);
    assertOwnership(club.ownerId, ownerId, 'Club');
    return this.clubsRepo.update(clubId, dto);
  }

  async uploadImages(
    clubId: string,
    ownerId: string,
    files: Express.Multer.File[],
  ): Promise<Club> {
    const club = await this.getById(clubId);
    assertOwnership(club.ownerId, ownerId, 'Club');

    // Check image limit (max 5)
    assertImageLimit(club.images, files.length, 5, 'Club');

    // Upload all files
    const uploadPromises = files.map((file) =>
      this.storageService.upload(file, 'clubs'),
    );
    const urls = await Promise.all(uploadPromises);

    return this.clubsRepo.addImages(clubId, urls);
  }

  async removeImage(clubId: string, ownerId: string, url: string): Promise<Club> {
    const club = await this.getById(clubId);
    assertOwnership(club.ownerId, ownerId, 'Club');

    // Verify the image exists and get the filtered array (throws if not found)
    const updatedImages = removeImageHelper(club.images, url, 'Club');

    // Delete from storage
    await this.storageService.delete(url);

    // Pass the pre-filtered array to the repo (Rule 2: no business logic in DB layer)
    return this.clubsRepo.removeImage(clubId, updatedImages);
  }

  async getStats(): Promise<{ clubsCount: number; usersCount: number; bookingsCount: number; citiesCount: number }> {
    return this.clubsRepo.getStats();
  }

  async approve(id: string, adminId: string): Promise<Club> {
    const club = await this.getById(id);

    if (club.status === ClubStatus.APPROVED) {
      throw new BadRequestException('Club is already approved');
    }

    const updatedClub = await this.clubsRepo.updateStatus(id, ClubStatus.APPROVED);

    this.eventEmitter.emit('club.status.changed', {
      clubId: updatedClub.id,
      clubName: updatedClub.name,
      ownerId: updatedClub.ownerId,
      status: 'APPROVED',
    });

    return updatedClub;
  }

  async reject(id: string, adminId: string, reason: string): Promise<Club> {
    const club = await this.getById(id);

    if (club.status === ClubStatus.REJECTED) {
      throw new BadRequestException('Club is already rejected');
    }

    const updatedClub = await this.clubsRepo.updateStatus(
      id,
      ClubStatus.REJECTED,
      reason,
    );

    this.eventEmitter.emit('club.status.changed', {
      clubId: updatedClub.id,
      clubName: updatedClub.name,
      ownerId: updatedClub.ownerId,
      status: 'REJECTED',
      rejectionReason: reason,
    });

    return updatedClub;
  }

  async block(id: string): Promise<Club> {
    const club = await this.getById(id);

    if (club.status === ClubStatus.BLOCKED) {
      throw new BadRequestException('Club is already blocked');
    }

    const updatedClub = await this.clubsRepo.updateStatus(id, ClubStatus.BLOCKED);

    this.eventEmitter.emit('club.status.changed', {
      clubId: updatedClub.id,
      clubName: updatedClub.name,
      ownerId: updatedClub.ownerId,
      status: 'BLOCKED',
    });

    return updatedClub;
  }

  /**
   * Admin: Update club revenue configuration.
   * - Updates cutType, cutValue, cutActive, and/or bookingApprovalMode
   * - Only provided fields are updated
   */
  async updateClubCut(clubId: string, dto: UpdateClubCutDto): Promise<Club> {
    const club = await this.getById(clubId);

    // Validate cutValue based on cutType
    if (dto.cutType && dto.cutValue !== undefined) {
      if (dto.cutType === 'PERCENTAGE' && (dto.cutValue < 0 || dto.cutValue > 100)) {
        throw new BadRequestException('Percentage cut must be between 0 and 100');
      }
      if (dto.cutType === 'FLAT' && dto.cutValue < 0) {
        throw new BadRequestException('Flat cut must be non-negative');
      }
    }

    return this.clubsRepo.updateClubCut(
      clubId,
      dto.cutType,
      dto.cutValue !== undefined ? toDecimal(dto.cutValue) : undefined,
      dto.cutActive,
      dto.bookingApprovalMode,
    );
  }

  /**
   * Admin: Get AR balance summary for a club.
   * Returns total owed and list of unsettled entries.
   */
  async getArBalance(clubId: string) {
    await this.getById(clubId); // Ensure club exists
    return this.arLedgerService.getBalance(clubId);
  }

  /**
   * Admin: Get all AR entries for a club (settled and unsettled).
   */
  async getArEntries(clubId: string) {
    await this.getById(clubId); // Ensure club exists
    return this.arLedgerService.getEntries(clubId);
  }

  /**
   * Admin: Record a payment from a club.
   * Payment is allocated to oldest unsettled AR entries first.
   */
  async recordArPayment(clubId: string, adminId: string, dto: RecordArPaymentDto) {
    await this.getById(clubId); // Ensure club exists
    return this.arLedgerService.recordPayment(
      clubId,
      toDecimal(dto.amountAfn),
      adminId,
      dto.note,
    );
  }

  async unblock(id: string): Promise<Club> {
    const club = await this.getById(id);

    if (club.status !== ClubStatus.BLOCKED) {
      throw new BadRequestException('Club is not blocked');
    }

    const updatedClub = await this.clubsRepo.updateStatus(id, ClubStatus.APPROVED);

    this.eventEmitter.emit('club.unblocked', {
      clubId: updatedClub.id,
      ownerId: updatedClub.ownerId,
      clubName: updatedClub.name,
    });

    return updatedClub;
  }

  async getAll(search?: string, cityId?: string): Promise<Club[]> {
    return this.clubsRepo.findAll(undefined, search, cityId);
  }
}

// Made with Bob
