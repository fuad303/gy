import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MatchmakingService } from '../matchmaking.service.js';
import { MATCHMAKING_REPO } from '../repo/matchmaking.repo.js';
import { TeamsService } from '../../teams/teams.service.js';
import { FeatureGateService } from '../../feature-gate/feature-gate.service.js';
import { FeeCalculatorService } from '../../fee-calculator/fee-calculator.service.js';
import { PlatformConfigService } from '../../platform-config/platform-config.service.js';

describe('MatchmakingService', () => {
  let service: MatchmakingService;
  let mockRepo: any;
  let mockTeamsRepo: any;
  let mockTeamsService: any;
  let mockFeeCalculator: any;
  let mockPlatformConfig: any;
  let mockEventEmitter: any;

  const mockMatchRequest = {
    id: 'request-1',
    requestingTeamId: 'team-1',
    targetTeamId: 'team-2',
    status: 'PENDING',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockTeam1 = {
    id: 'team-1',
    name: 'Team Alpha',
    status: 'ACTIVE',
    availability: 'AVAILABLE',
    createdById: 'user-1',
    cityId: 'city-1',
    images: [],
    creationFeePaid: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: { id: 'user-1', name: 'User 1', email: 'user1@test.com' },
    city: { id: 'city-1', nameFa: 'کابل', namePs: 'کابل' },
    members: [],
  };

  const mockTeam2 = {
    id: 'team-2',
    name: 'Team Beta',
    status: 'ACTIVE',
    availability: 'AVAILABLE',
    createdById: 'user-2',
    cityId: 'city-1',
    images: [],
    creationFeePaid: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: { id: 'user-2', name: 'User 2', email: 'user2@test.com' },
    city: { id: 'city-1', nameFa: 'کابل', namePs: 'کابل' },
    members: [],
  };

  beforeEach(async () => {
    mockRepo = {
      create: jest.fn(),
      findById: jest.fn(),
      findByTeam: jest.fn(),
      setStatus: jest.fn(),
      findPendingByTeams: jest.fn(),
      findByTeams: jest.fn(),
      findByTeam: jest.fn(),
      findAll: jest.fn(),
    };

    mockTeamsRepo = {
      isMember: jest.fn(),
      findById: jest.fn(),
      setAvailability: jest.fn(),
      findByMemberId: jest.fn(),
    };

    mockPlatformConfig = {
      isActive: jest.fn(),
      getValue: jest.fn(),
    };

    mockEventEmitter = {
      emit: jest.fn(),
    };

    mockFeeCalculator = {
      isProSubscriber: jest.fn().mockResolvedValue(false),
    };

    // TeamsService mock delegates to the repo-shaped mock so existing
    // assertions on mockTeamsRepo keep working.
    mockTeamsService = {
      isMember: (...args: any[]) => mockTeamsRepo.isMember(...args),
      getById: (id: string) => mockTeamsRepo.findById(id),
      setAvailabilitySystem: (...args: any[]) =>
        mockTeamsRepo.setAvailability(...args),
      getMyTeams: (userId: string) => mockTeamsRepo.findByMemberId(userId),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MatchmakingService,
        FeatureGateService,
        { provide: MATCHMAKING_REPO, useValue: mockRepo },
        { provide: TeamsService, useValue: mockTeamsService },
        { provide: FeeCalculatorService, useValue: mockFeeCalculator },
        { provide: PlatformConfigService, useValue: mockPlatformConfig },
        { provide: EventEmitter2, useValue: mockEventEmitter },
      ],
    }).compile();

    service = module.get<MatchmakingService>(MatchmakingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('sendRequest', () => {
    it('should successfully send a match request', async () => {
      mockTeamsRepo.isMember.mockResolvedValue(true);
      mockTeamsRepo.findById
        .mockResolvedValueOnce(mockTeam1)
        .mockResolvedValueOnce(mockTeam2);
      mockPlatformConfig.isActive.mockResolvedValue(false);
      mockRepo.create.mockResolvedValue(mockMatchRequest);

      const result = await service.sendRequest('team-1', 'user-1', 'team-2');

      expect(result).toEqual(mockMatchRequest);
      expect(mockTeamsRepo.isMember).toHaveBeenCalledWith('team-1', 'user-1');
      expect(mockTeamsRepo.findById).toHaveBeenCalledWith('team-1');
      expect(mockTeamsRepo.findById).toHaveBeenCalledWith('team-2');
      expect(mockRepo.create).toHaveBeenCalledWith('team-1', 'team-2');
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'match.request.sent',
        expect.objectContaining({
          requestId: 'request-1',
          requestingTeamId: 'team-1',
          targetTeamId: 'team-2',
        }),
      );
    });

    it('should throw ForbiddenException if user is not a member', async () => {
      mockTeamsRepo.isMember.mockResolvedValue(false);

      await expect(
        service.sendRequest('team-1', 'user-1', 'team-2'),
      ).rejects.toThrow(ForbiddenException);

      expect(mockTeamsRepo.isMember).toHaveBeenCalledWith('team-1', 'user-1');
      expect(mockTeamsRepo.findById).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if requesting team is not AVAILABLE', async () => {
      mockTeamsRepo.isMember.mockResolvedValue(true);
      mockTeamsRepo.findById.mockResolvedValueOnce({
        ...mockTeam1,
        availability: 'UNAVAILABLE',
      });

      await expect(
        service.sendRequest('team-1', 'user-1', 'team-2'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if requesting team is BLOCKED', async () => {
      mockTeamsRepo.isMember.mockResolvedValue(true);
      mockTeamsRepo.findById.mockResolvedValueOnce({
        ...mockTeam1,
        status: 'BLOCKED',
      });

      await expect(
        service.sendRequest('team-1', 'user-1', 'team-2'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if target team is not AVAILABLE', async () => {
      mockTeamsRepo.isMember.mockResolvedValue(true);
      mockTeamsRepo.findById
        .mockResolvedValueOnce(mockTeam1)
        .mockResolvedValueOnce({ ...mockTeam2, availability: 'UNAVAILABLE' });

      await expect(
        service.sendRequest('team-1', 'user-1', 'team-2'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if target team is BLOCKED', async () => {
      mockTeamsRepo.isMember.mockResolvedValue(true);
      mockTeamsRepo.findById
        .mockResolvedValueOnce(mockTeam1)
        .mockResolvedValueOnce({ ...mockTeam2, status: 'BLOCKED' });

      await expect(
        service.sendRequest('team-1', 'user-1', 'team-2'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw HttpException with 402 if matchmaking fee is active', async () => {
      mockTeamsRepo.isMember.mockResolvedValue(true);
      mockTeamsRepo.findById
        .mockResolvedValueOnce(mockTeam1)
        .mockResolvedValueOnce(mockTeam2);
      mockPlatformConfig.isActive.mockResolvedValue(true);
      mockPlatformConfig.getValue.mockResolvedValue('100');

      await expect(
        service.sendRequest('team-1', 'user-1', 'team-2'),
      ).rejects.toThrow(
        expect.objectContaining({
          status: HttpStatus.PAYMENT_REQUIRED,
        }),
      );

      expect(mockRepo.create).not.toHaveBeenCalled();
    });
  });

  describe('respond', () => {
    it('should successfully accept a match request', async () => {
      mockRepo.findById.mockResolvedValue(mockMatchRequest);
      mockTeamsRepo.isMember.mockResolvedValue(true);
      mockTeamsRepo.findById
        .mockResolvedValueOnce(mockTeam1)
        .mockResolvedValueOnce(mockTeam2);
      mockRepo.setStatus.mockResolvedValue({
        ...mockMatchRequest,
        status: 'ACCEPTED',
      });
      mockRepo.findPendingByTeams.mockResolvedValue([
        mockMatchRequest,
        { ...mockMatchRequest, id: 'request-2' },
      ]);

      const result = await service.respond('request-1', 'user-2', true);

      expect(result.status).toBe('ACCEPTED');
      expect(mockTeamsRepo.isMember).toHaveBeenCalledWith('team-2', 'user-2');
      expect(mockRepo.setStatus).toHaveBeenCalledWith('request-1', 'ACCEPTED');
      expect(mockRepo.setStatus).toHaveBeenCalledWith('request-2', 'CANCELLED');
      expect(mockTeamsRepo.setAvailability).toHaveBeenCalledWith(
        'team-1',
        'UNAVAILABLE',
      );
      expect(mockTeamsRepo.setAvailability).toHaveBeenCalledWith(
        'team-2',
        'UNAVAILABLE',
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'match.request.responded',
        expect.objectContaining({
          requestId: 'request-1',
          requestingTeamId: 'team-1',
          targetTeamId: 'team-2',
          response: 'ACCEPTED',
        }),
      );
    });

    it('should successfully reject a match request', async () => {
      mockRepo.findById.mockResolvedValue(mockMatchRequest);
      mockTeamsRepo.isMember.mockResolvedValue(true);
      mockTeamsRepo.findById
        .mockResolvedValueOnce(mockTeam1)
        .mockResolvedValueOnce(mockTeam2);
      mockRepo.setStatus.mockResolvedValue({
        ...mockMatchRequest,
        status: 'REJECTED',
      });

      const result = await service.respond('request-1', 'user-2', false);

      expect(result.status).toBe('REJECTED');
      expect(mockRepo.setStatus).toHaveBeenCalledWith('request-1', 'REJECTED');
      expect(mockTeamsRepo.setAvailability).not.toHaveBeenCalled();
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'match.request.responded',
        expect.objectContaining({
          requestId: 'request-1',
          requestingTeamId: 'team-1',
          targetTeamId: 'team-2',
          response: 'REJECTED',
        }),
      );
    });

    it('should throw ForbiddenException if user is not a member of target team', async () => {
      mockRepo.findById.mockResolvedValue(mockMatchRequest);
      mockTeamsRepo.isMember.mockResolvedValue(false);

      await expect(service.respond('request-1', 'user-3', true)).rejects.toThrow(
        ForbiddenException,
      );

      expect(mockRepo.setStatus).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if request is not PENDING', async () => {
      mockRepo.findById.mockResolvedValue({
        ...mockMatchRequest,
        status: 'ACCEPTED',
      });
      mockTeamsRepo.isMember.mockResolvedValue(true);

      await expect(service.respond('request-1', 'user-2', true)).rejects.toThrow(
        BadRequestException,
      );

      expect(mockRepo.setStatus).not.toHaveBeenCalled();
    });
  });

  describe('getMyRequests', () => {
    it('should return all requests for a team', async () => {
      const requests = [mockMatchRequest];
      mockRepo.findByTeam.mockResolvedValue(requests);

      const result = await service.getMyRequests('team-1');

      expect(result).toEqual(requests);
      expect(mockRepo.findByTeam).toHaveBeenCalledWith('team-1');
    });
  });

  describe('getRequestsByUser', () => {
    it('should return all requests for teams the user is a member of', async () => {
      mockTeamsRepo.findByMemberId.mockResolvedValue([mockTeam1, mockTeam2]);
      mockRepo.findByTeams.mockResolvedValue([
        mockMatchRequest,
        { ...mockMatchRequest, id: 'request-2', requestingTeamId: 'team-2' },
      ]);

      const result = await service.getRequestsByUser('user-1');

      expect(result).toHaveLength(2);
      expect(mockTeamsRepo.findByMemberId).toHaveBeenCalledWith('user-1');
      expect(mockRepo.findByTeams).toHaveBeenCalledWith(['team-1', 'team-2']);
    });

    it('should remove duplicate requests', async () => {
      mockTeamsRepo.findByMemberId.mockResolvedValue([mockTeam1, mockTeam2]);
      mockRepo.findByTeams.mockResolvedValue([mockMatchRequest]);

      const result = await service.getRequestsByUser('user-1');

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('request-1');
    });
  });

  describe('getAllRequests', () => {
    it('should return all match requests', async () => {
      const requests = [mockMatchRequest];
      mockRepo.findAll.mockResolvedValue(requests);

      const result = await service.getAllRequests();

      expect(result).toEqual(requests);
      expect(mockRepo.findAll).toHaveBeenCalled();
    });
  });
});

// Made with Bob