import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { TeamsService } from '../teams.service.js';
import { TEAMS_REPO } from '../repo/teams.repo.js';
import { PlatformConfigService } from '../../platform-config/platform-config.service.js';
import { CitiesService } from '../../cities/cities.service.js';
import { STORAGE_SERVICE } from '../../storage/storage.interface.js';
import { FeatureGateService } from '../../feature-gate/feature-gate.service.js';
import { FeeCalculatorService } from '../../fee-calculator/fee-calculator.service.js';

describe('TeamsService', () => {
  let service: TeamsService;
  let mockRepo: any;
  let mockPlatformConfig: any;
  let mockCitiesService: any;
  let mockStorage: any;
  let mockEventEmitter: any;
  let mockFeeCalculator: any;

  const mockTeam = {
    id: 'team-1',
    name: 'Test Team',
    createdById: 'user-1',
    status: 'ACTIVE',
    availability: 'UNAVAILABLE',
    images: [],
    creationFeePaid: false,
    cityId: 'city-1',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockTeamWithRelations = {
    ...mockTeam,
    createdBy: {
      id: 'user-1',
      name: 'Test User',
      email: 'test@example.com',
    },
    city: {
      id: 'city-1',
      nameFa: 'کابل',
      namePs: 'کابل',
    },
    members: [
      {
        id: 'member-1',
        teamId: 'team-1',
        userId: 'user-1',
        status: 'ACCEPTED',
        joinedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        user: {
          id: 'user-1',
          name: 'Test User',
          email: 'test@example.com',
          image: null,
        },
      },
    ],
  };

  beforeEach(async () => {
    mockRepo = {
      create: jest.fn(),
      findById: jest.fn(),
      findByMemberId: jest.fn(),
      findAvailableExcluding: jest.fn(),
      update: jest.fn(),
      addImages: jest.fn(),
      setAvailability: jest.fn(),
      setStatus: jest.fn(),
      findAll: jest.fn(),
      addMember: jest.fn(),
      updateMemberStatus: jest.fn(),
      findMembers: jest.fn(),
      findMembership: jest.fn(),
      isMember: jest.fn(),
      removeMember: jest.fn(),
    };
    mockRepo.findById.mockResolvedValue(mockTeamWithRelations);

    mockPlatformConfig = {
      isActive: jest.fn(),
      getValue: jest.fn(),
    };

    mockCitiesService = {
      assertCityActive: jest.fn(),
    };

    mockStorage = {
      upload: jest.fn(),
      delete: jest.fn(),
    };

    mockEventEmitter = {
      emit: jest.fn(),
    };

    mockFeeCalculator = {
      isProSubscriber: jest.fn().mockResolvedValue(false),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeamsService,
        FeatureGateService,
        { provide: TEAMS_REPO, useValue: mockRepo },
        { provide: PlatformConfigService, useValue: mockPlatformConfig },
        { provide: FeeCalculatorService, useValue: mockFeeCalculator },
        { provide: CitiesService, useValue: mockCitiesService },
        { provide: STORAGE_SERVICE, useValue: mockStorage },
        { provide: EventEmitter2, useValue: mockEventEmitter },
      ],
    }).compile();

    service = module.get<TeamsService>(TeamsService);
  });

  describe('createTeam', () => {
    const createDto = { name: 'Test Team', cityId: 'city-1' };

    it('should throw PaymentRequiredException when fee is active', async () => {
      mockPlatformConfig.isActive.mockResolvedValue(true);
      mockPlatformConfig.getValue.mockResolvedValue('200');

      await expect(service.createTeam('user-1', createDto)).rejects.toThrow(
        HttpException,
      );
      await expect(service.createTeam('user-1', createDto)).rejects.toThrow(
        expect.objectContaining({
          status: HttpStatus.PAYMENT_REQUIRED,
        }),
      );
    });

    it('should create team and add creator as member when fee is inactive', async () => {
      mockPlatformConfig.isActive.mockResolvedValue(false);
      mockCitiesService.assertCityActive.mockResolvedValue(undefined);
      mockRepo.create.mockResolvedValue(mockTeam);
      mockRepo.addMember.mockResolvedValue({});
      mockRepo.updateMemberStatus.mockResolvedValue({});
      mockRepo.findById.mockResolvedValue(mockTeamWithRelations);

      const result = await service.createTeam('user-1', createDto);

      expect(mockCitiesService.assertCityActive).toHaveBeenCalledWith('city-1');
      expect(mockRepo.create).toHaveBeenCalledWith('user-1', createDto);
      expect(mockRepo.addMember).toHaveBeenCalledWith('team-1', 'user-1');
      expect(mockRepo.updateMemberStatus).toHaveBeenCalledWith(
        'team-1',
        'user-1',
        'ACCEPTED',
        expect.any(Date),
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith('team.created', {
        teamId: 'team-1',
        creatorId: 'user-1',
      });
      expect(result).toEqual(mockTeamWithRelations);
    });
  });

  describe('invitePlayer', () => {
    it('should throw when team has 10 accepted members', async () => {
      mockRepo.isMember.mockResolvedValue(true); // assertIsMember: inviter is member

      // Create 10 accepted members
      const members = Array.from({ length: 10 }, (_, i) => ({
        id: `member-${i}`,
        teamId: 'team-1',
        userId: `user-${i}`,
        status: 'ACCEPTED',
        joinedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        user: {
          id: `user-${i}`,
          name: `User ${i}`,
          email: `user${i}@example.com`,
          image: null,
        },
      }));

      mockRepo.findMembers.mockResolvedValue(members);

      await expect(
        service.invitePlayer('team-1', 'user-1', 'user-11'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.invitePlayer('team-1', 'user-1', 'user-11'),
      ).rejects.toThrow('Team is full (maximum 10 members)');
    });

    it('should successfully invite player when team has space', async () => {
      mockRepo.isMember.mockResolvedValue(true); // Inviter is member

      const members = Array.from({ length: 5 }, (_, i) => ({
        id: `member-${i}`,
        teamId: 'team-1',
        userId: `user-${i}`,
        status: 'ACCEPTED',
        joinedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        user: {
          id: `user-${i}`,
          name: `User ${i}`,
          email: `user${i}@example.com`,
          image: null,
        },
      }));

      mockRepo.findMembers.mockResolvedValue(members);
      mockRepo.addMember.mockResolvedValue({});

      await service.invitePlayer('team-1', 'user-1', 'user-6');

      expect(mockRepo.addMember).toHaveBeenCalledWith('team-1', 'user-6');
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'team.invitation.sent',
        expect.objectContaining({
          teamId: 'team-1',
          invitedUserId: 'user-6',
          invitedByUserId: 'user-1',
        }),
      );
    });
  });

  describe('respondToInvite', () => {
    const mockMembership = {
      id: 'member-1',
      teamId: 'team-1',
      userId: 'user-2',
      status: 'PENDING',
      joinedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should emit team.invite.accepted when accepting', async () => {
      mockRepo.findMembership.mockResolvedValue(mockMembership);
      mockRepo.findMembers.mockResolvedValue([
        { status: 'ACCEPTED' },
        { status: 'ACCEPTED' },
      ]);
      mockRepo.updateMemberStatus.mockResolvedValue({});

      await service.respondToInvite('team-1', 'user-2', true);

      expect(mockRepo.updateMemberStatus).toHaveBeenCalledWith(
        'team-1',
        'user-2',
        'ACCEPTED',
        expect.any(Date),
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'team.invitation.responded',
        expect.objectContaining({
          teamId: 'team-1',
          respondedUserId: 'user-2',
          response: 'ACCEPTED',
        }),
      );
    });

    it('should emit team.invite.rejected when rejecting', async () => {
      mockRepo.findMembership.mockResolvedValue(mockMembership);
      mockRepo.updateMemberStatus.mockResolvedValue({});

      await service.respondToInvite('team-1', 'user-2', false);

      expect(mockRepo.updateMemberStatus).toHaveBeenCalledWith(
        'team-1',
        'user-2',
        'REJECTED',
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'team.invitation.responded',
        expect.objectContaining({
          teamId: 'team-1',
          respondedUserId: 'user-2',
          response: 'REJECTED',
        }),
      );
    });

    it('should throw when team is full on accept', async () => {
      mockRepo.findMembership.mockResolvedValue(mockMembership);

      // Create 10 accepted members
      const members = Array.from({ length: 10 }, () => ({
        status: 'ACCEPTED',
      }));
      mockRepo.findMembers.mockResolvedValue(members);

      await expect(
        service.respondToInvite('team-1', 'user-2', true),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.respondToInvite('team-1', 'user-2', true),
      ).rejects.toThrow('Team is full (maximum 10 members)');
    });
  });

  describe('uploadImages', () => {
    it('should throw when total images exceed 3', async () => {
      const teamWithImages = {
        ...mockTeamWithRelations,
        images: ['url1.jpg', 'url2.jpg', 'url3.jpg'],
      };

      mockRepo.isMember.mockResolvedValue(true);
      mockRepo.findById.mockResolvedValue(teamWithImages);

      const files = [{ originalname: 'test.jpg' }] as Express.Multer.File[];

      await expect(
        service.uploadImages('team-1', 'user-1', files),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.uploadImages('team-1', 'user-1', files),
      ).rejects.toThrow('Team can have maximum 3 images');
    });

    it('should successfully upload images when under limit', async () => {
      mockRepo.isMember.mockResolvedValue(true);
      mockRepo.findById.mockResolvedValue(mockTeamWithRelations);
      mockStorage.upload.mockResolvedValue('https://example.com/image.jpg');
      mockRepo.addImages.mockResolvedValue(mockTeam);

      const files = [
        { originalname: 'test.jpg', mimetype: 'image/jpeg', size: 1024 },
      ] as Express.Multer.File[];

      await service.uploadImages('team-1', 'user-1', files);

      expect(mockStorage.upload).toHaveBeenCalledWith(files[0], 'teams');
      expect(mockRepo.addImages).toHaveBeenCalledWith('team-1', [
        'https://example.com/image.jpg',
      ]);
    });
  });

  describe('blockTeam', () => {
    it('should block team and emit event', async () => {
      mockRepo.setStatus.mockResolvedValue({ ...mockTeam, status: 'BLOCKED' });

      await service.blockTeam('team-1');

      expect(mockRepo.setStatus).toHaveBeenCalledWith('team-1', 'BLOCKED');
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'team.blocked',
        expect.objectContaining({ teamId: 'team-1' }),
      );
    });
  });

  describe('unblockTeam', () => {
    it('should unblock team, set availability to UNAVAILABLE, and emit event', async () => {
      mockRepo.setStatus.mockResolvedValue({ ...mockTeam, status: 'ACTIVE' });
      mockRepo.setAvailability.mockResolvedValue(mockTeam);

      await service.unblockTeam('team-1');

      expect(mockRepo.setStatus).toHaveBeenCalledWith('team-1', 'ACTIVE');
      expect(mockRepo.setAvailability).toHaveBeenCalledWith(
        'team-1',
        'UNAVAILABLE',
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'team.unblocked',
        expect.objectContaining({ teamId: 'team-1' }),
      );
    });
  });
});

// Made with Bob