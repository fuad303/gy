import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BadRequestException } from '@nestjs/common';
import { ClubsService } from '../clubs.service.js';
import { CLUBS_REPO, type IClubsRepo } from '../repo/clubs.repo.js';
import { STORAGE_SERVICE, type IStorageService } from '../../storage/storage.interface.js';
import { CitiesService } from '../../cities/cities.service.js';
import { PlatformConfigService } from '../../platform-config/platform-config.service.js';
import { ArLedgerService } from '../../ar-ledger/ar-ledger.service.js';
import { ClubStatus } from '../../generated/prisma/client.js';

describe('ClubsService', () => {
  let service: ClubsService;
  let clubsRepo: jest.Mocked<IClubsRepo>;
  let storageService: jest.Mocked<IStorageService>;
  let eventEmitter: jest.Mocked<EventEmitter2>;
  let citiesService: jest.Mocked<CitiesService>;
  let platformConfig: jest.Mocked<PlatformConfigService>;

  const mockClub = {
    id: 'club-1',
    ownerId: 'owner-1',
    name: 'Test Club',
    description: 'Test Description',
    location: 'Test Location',
    cityId: 'city-1',
    googleMapsLink: null,
    status: ClubStatus.PENDING,
    images: [],
    rejectionReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockClubsRepo: Partial<IClubsRepo> = {
      create: jest.fn(),
      findAll: jest.fn(),
      findById: jest.fn(),
      findByOwnerId: jest.fn(),
      update: jest.fn(),
      updateStatus: jest.fn(),
      addImages: jest.fn(),
      removeImage: jest.fn(),
      countApprovedClubsByOwner: jest.fn(),
      createRegistrationRequest: jest.fn(),
      findRegistrationRequestById: jest.fn(),
      findRegistrationRequestsByOwner: jest.fn(),
      findAllRegistrationRequests: jest.fn(),
      updateRegistrationRequestStatus: jest.fn(),
      approveRegistrationAndCreateClub: jest.fn(),
      getStats: jest.fn(),
    };

    const mockStorageService: Partial<IStorageService> = {
      upload: jest.fn(),
      delete: jest.fn(),
    };

    const mockEventEmitter: Partial<EventEmitter2> = {
      emit: jest.fn(),
    };

    const mockCitiesService = {
      assertCityActive: jest.fn().mockResolvedValue(undefined),
    };

    const mockPlatformConfig = {
      isActive: jest.fn().mockResolvedValue(false),
      getValue: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClubsService,
        { provide: CLUBS_REPO, useValue: mockClubsRepo },
        { provide: STORAGE_SERVICE, useValue: mockStorageService },
        { provide: EventEmitter2, useValue: mockEventEmitter },
        { provide: CitiesService, useValue: mockCitiesService },
        { provide: PlatformConfigService, useValue: mockPlatformConfig },
        {
          provide: ArLedgerService,
          useValue: {
            getBalance: jest.fn(),
            getEntries: jest.fn(),
            recordPayment: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ClubsService>(ClubsService);
    clubsRepo = module.get(CLUBS_REPO);
    storageService = module.get(STORAGE_SERVICE);
    eventEmitter = module.get(EventEmitter2);
    citiesService = module.get(CitiesService);
    platformConfig = module.get(PlatformConfigService);
  });

  describe('submitRegistrationRequest', () => {
    it('should create a registration request and emit event', async () => {
      const dto = {
        name: 'Test Club',
        description: 'Test Description',
        location: 'Test Location',
        cityId: 'city-1',
      };
      const mockRequest = {
        id: 'req-1',
        ownerId: 'owner-1',
        clubNumber: 1,
        status: 'PENDING' as const,
        feePaid: false,
        feeAmountAfn: { toString: () => '0' } as any,
        cityId: 'city-1',
        name: dto.name,
        description: dto.description,
        location: dto.location,
        googleMapsLink: null,
        images: [],
        rejectionReason: null,
        reviewedById: null,
        reviewedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (clubsRepo.countApprovedClubsByOwner as jest.Mock).mockResolvedValue(0);
      (clubsRepo.createRegistrationRequest as jest.Mock).mockResolvedValue(mockRequest);

      const result = await service.submitRegistrationRequest('owner-1', dto);

      expect(citiesService.assertCityActive).toHaveBeenCalledWith('city-1');
      expect(clubsRepo.countApprovedClubsByOwner).toHaveBeenCalledWith('owner-1');
      expect(clubsRepo.createRegistrationRequest).toHaveBeenCalledWith(
        'owner-1', 1, dto, false, expect.anything(),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith('club.registration.requested', expect.any(Object));
      expect(result).toEqual(mockRequest);
    });

    it('should create request for 2nd+ club (fee check currently disabled pending payment flow)', async () => {
      const dto = {
        name: 'Test Club 2',
        description: 'Test Description',
        location: 'Test Location',
        cityId: 'city-1',
      };
      const mockRequest = {
        id: 'req-2',
        ownerId: 'owner-1',
        clubNumber: 2,
        status: 'PENDING' as const,
        feePaid: false,
        feeAmountAfn: { toString: () => '0' } as any,
        cityId: 'city-1',
        name: dto.name,
        description: dto.description,
        location: dto.location,
        googleMapsLink: null,
        images: [],
        rejectionReason: null,
        reviewedById: null,
        reviewedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (clubsRepo.countApprovedClubsByOwner as jest.Mock).mockResolvedValue(1);
      (clubsRepo.createRegistrationRequest as jest.Mock).mockResolvedValue(mockRequest);

      const result = await service.submitRegistrationRequest('owner-1', dto);

      // clubNumber should be 2 (1 approved + 1)
      expect(clubsRepo.createRegistrationRequest).toHaveBeenCalledWith(
        'owner-1', 2, dto, false, expect.anything(),
      );
      expect(result).toEqual(mockRequest);
    });
  });

  describe('getMyClub', () => {
    it('should return the oldest club when owner has multiple clubs', async () => {
      const oldestClub = {
        ...mockClub,
        id: 'club-1',
        createdAt: new Date('2024-01-01'),
      };
      
      // Mock returns oldest club (deterministic behavior)
      clubsRepo.findByOwnerId.mockResolvedValue(oldestClub);

      const result = await service.getMyClub('owner-1');

      expect(clubsRepo.findByOwnerId).toHaveBeenCalledWith('owner-1');
      expect(result).toEqual(oldestClub);
      expect(result.id).toBe('club-1'); // Always returns the same club
    });

    it('should throw NotFoundException when owner has no clubs', async () => {
      clubsRepo.findByOwnerId.mockResolvedValue(null);

      await expect(service.getMyClub('owner-1')).rejects.toThrow();
    });
  });

  describe('uploadImages', () => {
    it('should throw BadRequestException when exceeding 5-image limit', async () => {
      const clubWithImages = { ...mockClub, images: ['img1', 'img2', 'img3'] };
      clubsRepo.findById.mockResolvedValue(clubWithImages);

      const files = [
        { originalname: 'test1.jpg' },
        { originalname: 'test2.jpg' },
        { originalname: 'test3.jpg' },
      ] as Express.Multer.File[];

      await expect(
        service.uploadImages('club-1', 'owner-1', files),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('approve', () => {
    it('should approve club and emit club.approved event', async () => {
      clubsRepo.findById.mockResolvedValue(mockClub);
      const approvedClub = { ...mockClub, status: ClubStatus.APPROVED };
      clubsRepo.updateStatus.mockResolvedValue(approvedClub);

      const result = await service.approve('club-1', 'admin-1');

      expect(clubsRepo.updateStatus).toHaveBeenCalledWith('club-1', ClubStatus.APPROVED);
      expect(eventEmitter.emit).toHaveBeenCalledWith('club.status.changed', {
        clubId: approvedClub.id,
        ownerId: approvedClub.ownerId,
        clubName: approvedClub.name,
        status: 'APPROVED',
      });
      expect(result).toEqual(approvedClub);
    });
  });
});

// Made with Bob
