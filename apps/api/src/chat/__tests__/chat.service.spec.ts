import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MatchStatus } from '../../generated/prisma/client.js';
import { ChatService } from '../chat.service.js';
import { CHAT_REPO } from '../repo/chat.repo.js';
import type { ChatRepo } from '../repo/chat.repo.js';
import { MatchmakingService } from '../../matchmaking/matchmaking.service.js';
import { toDecimal } from '../../utils/money.helper.js';

describe('ChatService', () => {
  let service: ChatService;
  let mockChatRepo: jest.Mocked<ChatRepo>;
  let mockMatchmakingService: jest.Mocked<MatchmakingService>;

  const mockMatchRequest = {
    id: 'match-1',
    requestingTeamId: 'team-1',
    targetTeamId: 'team-2',
    status: MatchStatus.ACCEPTED,
    feePaid: false,
    feeAmountAfn: toDecimal(0),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockMessage = {
    id: 'msg-1',
    matchRequestId: 'match-1',
    senderId: 'user-1',
    body: 'Hello team!',
    sentAt: new Date(),
    sender: {
      id: 'user-1',
      email: 'user1@test.com',
      name: 'User One',
      image: null,
    },
  };

  const mockMessages = [
    mockMessage,
    {
      id: 'msg-2',
      matchRequestId: 'match-1',
      senderId: 'user-2',
      body: 'Hi there!',
      sentAt: new Date(),
      sender: {
        id: 'user-2',
        email: 'user2@test.com',
        name: 'User Two',
        image: null,
      },
    },
  ];

  beforeEach(async () => {
    mockChatRepo = {
      saveMessage: jest.fn(),
      findMessages: jest.fn(),
      canAccess: jest.fn(),
    } as jest.Mocked<ChatRepo>;

    mockMatchmakingService = {
      getById: jest.fn(),
    } as unknown as jest.Mocked<MatchmakingService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatService,
        { provide: CHAT_REPO, useValue: mockChatRepo },
        { provide: MatchmakingService, useValue: mockMatchmakingService },
      ],
    }).compile();

    service = module.get<ChatService>(ChatService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getHistory', () => {
    it('should return chat history for authorized user', async () => {
      mockMatchmakingService.getById.mockResolvedValue(mockMatchRequest);
      mockChatRepo.canAccess.mockResolvedValue(true);
      mockChatRepo.findMessages.mockResolvedValue(mockMessages);

      const result = await service.getHistory('match-1', 'user-1');

      expect(result).toEqual(mockMessages);
      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).toHaveBeenCalledWith('match-1', 'user-1');
      expect(mockChatRepo.findMessages).toHaveBeenCalledWith('match-1');
    });

    it('should throw NotFoundException if match request not found', async () => {
      mockMatchmakingService.getById.mockResolvedValue(null);

      await expect(service.getHistory('match-1', 'user-1')).rejects.toThrow(
        NotFoundException,
      );

      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).not.toHaveBeenCalled();
      expect(mockChatRepo.findMessages).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if match request is not ACCEPTED', async () => {
      const pendingMatch = { ...mockMatchRequest, status: MatchStatus.PENDING };
      mockMatchmakingService.getById.mockResolvedValue(pendingMatch);

      await expect(service.getHistory('match-1', 'user-1')).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.getHistory('match-1', 'user-1')).rejects.toThrow(
        'Chat is only available for accepted match requests',
      );

      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).not.toHaveBeenCalled();
      expect(mockChatRepo.findMessages).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if user does not have access', async () => {
      mockMatchmakingService.getById.mockResolvedValue(mockMatchRequest);
      mockChatRepo.canAccess.mockResolvedValue(false);

      await expect(service.getHistory('match-1', 'user-3')).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.getHistory('match-1', 'user-3')).rejects.toThrow(
        'You do not have access to this chat room',
      );

      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).toHaveBeenCalledWith('match-1', 'user-3');
      expect(mockChatRepo.findMessages).not.toHaveBeenCalled();
    });

    it('should return empty array if no messages exist', async () => {
      mockMatchmakingService.getById.mockResolvedValue(mockMatchRequest);
      mockChatRepo.canAccess.mockResolvedValue(true);
      mockChatRepo.findMessages.mockResolvedValue([]);

      const result = await service.getHistory('match-1', 'user-1');

      expect(result).toEqual([]);
      expect(mockChatRepo.findMessages).toHaveBeenCalledWith('match-1');
    });
  });

  describe('saveMessage', () => {
    it('should save and return message for authorized user', async () => {
      mockMatchmakingService.getById.mockResolvedValue(mockMatchRequest);
      mockChatRepo.canAccess.mockResolvedValue(true);
      mockChatRepo.saveMessage.mockResolvedValue(mockMessage);

      const result = await service.saveMessage(
        'match-1',
        'user-1',
        'Hello team!',
      );

      expect(result).toEqual(mockMessage);
      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).toHaveBeenCalledWith('match-1', 'user-1');
      expect(mockChatRepo.saveMessage).toHaveBeenCalledWith(
        'match-1',
        'user-1',
        'Hello team!',
      );
    });

    it('should throw NotFoundException if match request not found', async () => {
      mockMatchmakingService.getById.mockResolvedValue(null);

      await expect(
        service.saveMessage('match-1', 'user-1', 'Hello'),
      ).rejects.toThrow(NotFoundException);

      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).not.toHaveBeenCalled();
      expect(mockChatRepo.saveMessage).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if match request is not ACCEPTED', async () => {
      const rejectedMatch = { ...mockMatchRequest, status: MatchStatus.REJECTED };
      mockMatchmakingService.getById.mockResolvedValue(rejectedMatch);

      await expect(
        service.saveMessage('match-1', 'user-1', 'Hello'),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.saveMessage('match-1', 'user-1', 'Hello'),
      ).rejects.toThrow('Chat is only available for accepted match requests');

      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).not.toHaveBeenCalled();
      expect(mockChatRepo.saveMessage).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if user does not have access', async () => {
      mockMatchmakingService.getById.mockResolvedValue(mockMatchRequest);
      mockChatRepo.canAccess.mockResolvedValue(false);

      await expect(
        service.saveMessage('match-1', 'user-3', 'Hello'),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.saveMessage('match-1', 'user-3', 'Hello'),
      ).rejects.toThrow('You do not have access to this chat room');

      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).toHaveBeenCalledWith('match-1', 'user-3');
      expect(mockChatRepo.saveMessage).not.toHaveBeenCalled();
    });

    it('should handle long messages correctly', async () => {
      const longMessage = 'A'.repeat(2000);
      mockMatchmakingService.getById.mockResolvedValue(mockMatchRequest);
      mockChatRepo.canAccess.mockResolvedValue(true);
      mockChatRepo.saveMessage.mockResolvedValue({
        ...mockMessage,
        body: longMessage,
      });

      const result = await service.saveMessage('match-1', 'user-1', longMessage);

      expect(result.body).toEqual(longMessage);
      expect(mockChatRepo.saveMessage).toHaveBeenCalledWith(
        'match-1',
        'user-1',
        longMessage,
      );
    });
  });

  describe('canAccess', () => {
    it('should return true if user has access to ACCEPTED match', async () => {
      mockMatchmakingService.getById.mockResolvedValue(mockMatchRequest);
      mockChatRepo.canAccess.mockResolvedValue(true);

      const result = await service.canAccess('match-1', 'user-1');

      expect(result).toBe(true);
      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).toHaveBeenCalledWith('match-1', 'user-1');
    });

    it('should return false if match request not found', async () => {
      mockMatchmakingService.getById.mockResolvedValue(null);

      const result = await service.canAccess('match-1', 'user-1');

      expect(result).toBe(false);
      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).not.toHaveBeenCalled();
    });

    it('should return false if match request is not ACCEPTED', async () => {
      const pendingMatch = { ...mockMatchRequest, status: MatchStatus.PENDING };
      mockMatchmakingService.getById.mockResolvedValue(pendingMatch);

      const result = await service.canAccess('match-1', 'user-1');

      expect(result).toBe(false);
      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).not.toHaveBeenCalled();
    });

    it('should return false if user does not have access', async () => {
      mockMatchmakingService.getById.mockResolvedValue(mockMatchRequest);
      mockChatRepo.canAccess.mockResolvedValue(false);

      const result = await service.canAccess('match-1', 'user-3');

      expect(result).toBe(false);
      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).toHaveBeenCalledWith('match-1', 'user-3');
    });

    it('should handle CANCELLED match requests', async () => {
      const cancelledMatch = { ...mockMatchRequest, status: MatchStatus.CANCELLED };
      mockMatchmakingService.getById.mockResolvedValue(cancelledMatch);

      const result = await service.canAccess('match-1', 'user-1');

      expect(result).toBe(false);
      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).not.toHaveBeenCalled();
    });

    it('should handle REJECTED match requests', async () => {
      const rejectedMatch = { ...mockMatchRequest, status: MatchStatus.REJECTED };
      mockMatchmakingService.getById.mockResolvedValue(rejectedMatch);

      const result = await service.canAccess('match-1', 'user-1');

      expect(result).toBe(false);
      expect(mockMatchmakingService.getById).toHaveBeenCalledWith('match-1');
      expect(mockChatRepo.canAccess).not.toHaveBeenCalled();
    });
  });
});

// Made with Bob