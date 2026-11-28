import { Club, ClubStatus, ClubRegistrationRequest, ClubRegistrationStatus, ClubCutType, BookingApprovalMode, Prisma, User } from '../../generated/prisma/client.js';
import { CreateClubDto } from '../dto/create-club.dto.js';
import { UpdateClubDto } from '../dto/update-club.dto.js';
import { CreateRegistrationRequestDto } from '../dto/create-registration-request.dto.js';

export const CLUBS_REPO = 'CLUBS_REPO';

export type ClubRegistrationRequestWithOwner = ClubRegistrationRequest & {
  owner: User;
};

export interface IClubsRepo {
  create(ownerId: string, dto: CreateClubDto): Promise<Club>;
  findAll(status?: ClubStatus, search?: string, cityId?: string): Promise<Club[]>;
  findById(id: string): Promise<Club | null>;
  findByOwnerId(ownerId: string): Promise<Club | null>;
  findAllByOwnerId(ownerId: string): Promise<Club[]>;
  findApprovedByOwnerId(ownerId: string): Promise<Club[]>;
  update(id: string, dto: UpdateClubDto): Promise<Club>;
  updateStatus(
    id: string,
    status: ClubStatus,
    rejectionReason?: string,
  ): Promise<Club>;
  addImages(id: string, urls: string[]): Promise<Club>;
  getStats(): Promise<{ clubsCount: number; usersCount: number; bookingsCount: number; citiesCount: number }>;
  removeImage(id: string, updatedImages: string[]): Promise<Club>;

  // ── Registration Request methods ────────────────────────────────────────
  createRegistrationRequest(
    ownerId: string,
    clubNumber: number,
    dto: CreateRegistrationRequestDto,
    feePaid: boolean,
    feeAmountAfn: Prisma.Decimal,
  ): Promise<ClubRegistrationRequest>;

  findRegistrationRequestById(id: string): Promise<ClubRegistrationRequest | null>;

  findRegistrationRequestsByOwner(ownerId: string): Promise<ClubRegistrationRequest[]>;

  findAllRegistrationRequests(status?: ClubRegistrationStatus): Promise<ClubRegistrationRequestWithOwner[]>;

  updateRegistrationRequestStatus(
    id: string,
    status: ClubRegistrationStatus,
    reviewedById: string,
    rejectionReason?: string,
  ): Promise<ClubRegistrationRequest>;

  /** Returns count of APPROVED Club records owned by this user */
  countApprovedClubsByOwner(ownerId: string): Promise<number>;

  /**
   * Atomically approve a registration request and create the club.
   * This ensures the club is created with APPROVED status and the request
   * is updated in a single transaction.
   */
  approveRegistrationAndCreateClub(
    requestId: string,
    ownerId: string,
    clubData: CreateClubDto,
    reviewedById: string,
    registrationFeeRequired: boolean,
    registrationFeeAfn: Prisma.Decimal,
  ): Promise<Club>;

  /**
   * Update club revenue configuration (admin only).
   * Updates cutType, cutValue, cutActive, and/or bookingApprovalMode.
   */
  updateClubCut(
    clubId: string,
    cutType?: ClubCutType,
    cutValue?: Prisma.Decimal,
    cutActive?: boolean,
    bookingApprovalMode?: BookingApprovalMode,
  ): Promise<Club>;
}

// Made with Bob
