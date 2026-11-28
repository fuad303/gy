import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UsersService } from '../users.service.js';
import type { UsersRepo } from '../repo/users.repo.js';
import { USERS_REPO } from '../repo/users.repo.js';
import { PlatformConfigService } from '../../platform-config/platform-config.service.js';
import { CitiesService } from '../../cities/cities.service.js';
import { STORAGE_SERVICE } from '../../storage/storage.interface.js';
import type { User, UserStatus } from '../../generated/prisma/client.js';

describe('UsersService', () => {
  let service: UsersService;
  let repo: jest.Mocked<UsersRepo>;
  let platformConfig: jest.Mocked<PlatformConfigService>;
  let citiesService: jest.Mocked<CitiesService>;
  let storage: jest.Mocked<any>;
  let eventEmitter: jest.Mocked<EventEmitter2>;

  const mockUser: User = {
    id: 'user-123',
    email: 'test@example.com',
    name: 'Test User',
    emailVerified: true,
    role: 'PLAYER',
    status: 'ACTIVE',
    preferredLanguage: 'EN',
    image: null,
    fcmToken: null,
    cityId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockAdmin = {
    id: 'admin-123',
    email: 'admin@example.com',
    name: 'Admin User',
    role: 'ADMIN' as const,
    status: 'ACTIVE' as UserStatus,
    image: null,
    preferredLanguage: 'EN',
  };

  beforeEach(async () => {
    const mockRepo = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      update: jest.fn(),
      updateProfileImage: jest.fn(),
      setStatus: jest.fn(),
      findAll: jest.fn(),
      findPendingClubOwners: jest.fn(),
      searchByName: jest.fn(),
    };

    const mockPlatformConfig = {
      isActive: jest.fn(),
      get: jest.fn(),
      getValue: jest.fn(),
      set: jest.fn(),
      getAll: jest.fn(),
    };

    const mockCitiesService = {
      assertCityActive: jest.fn().mockResolvedValue(undefined),
    };

    const mockStorage = {
      upload: jest.fn(),
      delete: jest.fn(),
    };

    const mockEventEmitter = {
      emit: jest.fn(),
      on: jest.fn(),
      once: jest.fn(),
      removeListener: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: USERS_REPO, useValue: mockRepo },
        { provide: PlatformConfigService, useValue: mockPlatformConfig },
        { provide: CitiesService, useValue: mockCitiesService },
        { provide: STORAGE_SERVICE, useValue: mockStorage },
        { provide: EventEmitter2, useValue: mockEventEmitter },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    repo = module.get(USERS_REPO);
    platformConfig = module.get(PlatformConfigService);
    storage = module.get(STORAGE_SERVICE);
    eventEmitter = module.get(EventEmitter2);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getMe', () => {
    it('should return user profile', async () => {
      repo.findById.mockResolvedValue(mockUser);

      const result = await service.getMe('user-123');

      expect(result).toEqual(mockUser);
      expect(repo.findById).toHaveBeenCalledWith('user-123');
    });

    it('should throw NotFoundException if user not found', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.getMe('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateMe', () => {
    it('should update user profile', async () => {
      const dto = { name: 'Updated Name', preferredLanguage: 'FA' as const };
      const updatedUser = { ...mockUser, ...dto };

      repo.findById.mockResolvedValue(mockUser);
      repo.update.mockResolvedValue(updatedUser);

      const result = await service.updateMe('user-123', dto);

      expect(result).toEqual(updatedUser);
      expect(repo.update).toHaveBeenCalledWith('user-123', dto);
    });

    it('should throw ForbiddenException if user is blocked', async () => {
      const blockedUser = { ...mockUser, status: 'BLOCKED' as UserStatus };
      repo.findById.mockResolvedValue(blockedUser);

      await expect(service.updateMe('user-123', { name: 'New Name' })).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('uploadProfileImage', () => {
    const mockFile = {
      fieldname: 'file',
      originalname: 'profile.jpg',
      encoding: '7bit',
      mimetype: 'image/jpeg',
      size: 1024 * 1024, // 1 MB
      buffer: Buffer.from('fake-image-data'),
    } as Express.Multer.File;

    it('should upload profile image when toggle is enabled', async () => {
      const imageUrl = '/uploads/profiles/uuid.jpg';
      const updatedUser = { ...mockUser, image: imageUrl };

      platformConfig.isActive.mockResolvedValue(true);
      repo.findById.mockResolvedValue(mockUser);
      storage.upload.mockResolvedValue(imageUrl);
      repo.updateProfileImage.mockResolvedValue(updatedUser);

      const result = await service.uploadProfileImage('user-123', mockFile);

      expect(result).toEqual(updatedUser);
      expect(platformConfig.isActive).toHaveBeenCalledWith('user_profile_image_upload');
      expect(storage.upload).toHaveBeenCalledWith(mockFile, 'profiles');
      expect(repo.updateProfileImage).toHaveBeenCalledWith('user-123', imageUrl);
    });

    it('should throw ForbiddenException when toggle is disabled', async () => {
      platformConfig.isActive.mockResolvedValue(false);

      await expect(service.uploadProfileImage('user-123', mockFile)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.uploadProfileImage('user-123', mockFile)).rejects.toThrow(
        'Profile image upload is currently disabled',
      );

      expect(storage.upload).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if user is blocked', async () => {
      const blockedUser = { ...mockUser, status: 'BLOCKED' as UserStatus };

      platformConfig.isActive.mockResolvedValue(true);
      repo.findById.mockResolvedValue(blockedUser);

      await expect(service.uploadProfileImage('user-123', mockFile)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('searchByName', () => {
    it('should search users by name', async () => {
      const users = [mockUser];
      repo.searchByName.mockResolvedValue(users);

      const result = await service.searchByName('Test');

      expect(result).toEqual(users);
      expect(repo.searchByName).toHaveBeenCalledWith('Test');
    });
  });

  describe('blockUser', () => {
    it('should block a user and emit event', async () => {
      const updatedUser = { ...mockUser, status: 'BLOCKED' as UserStatus };

      repo.findById.mockResolvedValue(mockUser);
      repo.setStatus.mockResolvedValue(updatedUser);

      const result = await service.blockUser('user-123', mockAdmin);

      expect(result).toEqual(updatedUser);
      expect(repo.setStatus).toHaveBeenCalledWith('user-123', 'BLOCKED');
      expect(eventEmitter.emit).toHaveBeenCalledWith('user.blocked', {
        userId: 'user-123',
        userName: 'Test User',
        blockedBy: 'admin-123',
        blockedByName: 'Admin User',
      });
    });

    it('should return user if already blocked (no-op)', async () => {
      const blockedUser = { ...mockUser, status: 'BLOCKED' as UserStatus };

      repo.findById.mockResolvedValue(blockedUser);

      const result = await service.blockUser('user-123', mockAdmin);

      expect(result).toEqual(blockedUser);
      expect(repo.setStatus).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
  });

  describe('unblockUser', () => {
    it('should unblock a user and emit event', async () => {
      const blockedUser = { ...mockUser, status: 'BLOCKED' as UserStatus };
      const updatedUser = { ...mockUser, status: 'ACTIVE' as UserStatus };

      repo.findById.mockResolvedValue(blockedUser);
      repo.setStatus.mockResolvedValue(updatedUser);

      const result = await service.unblockUser('user-123', mockAdmin);

      expect(result).toEqual(updatedUser);
      expect(repo.setStatus).toHaveBeenCalledWith('user-123', 'ACTIVE');
      expect(eventEmitter.emit).toHaveBeenCalledWith('user.unblocked', {
        userId: 'user-123',
        userName: 'Test User',
        unblockedBy: 'admin-123',
        unblockedByName: 'Admin User',
      });
    });

    it('should return user if already active (no-op)', async () => {
      repo.findById.mockResolvedValue(mockUser);

      const result = await service.unblockUser('user-123', mockAdmin);

      expect(result).toEqual(mockUser);
      expect(repo.setStatus).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return all users with filters', async () => {
      const users = [mockUser];
      const filters = { role: 'PLAYER' as const, status: 'ACTIVE' as UserStatus };

      repo.findAll.mockResolvedValue(users);

      const result = await service.findAll(filters);

      expect(result).toEqual(users);
      expect(repo.findAll).toHaveBeenCalledWith(filters);
    });
  });

  describe('findPendingClubOwners', () => {
    it('should return all club owners', async () => {
      const clubOwners = [{ ...mockUser, role: 'CLUB_OWNER' as const }];

      repo.findPendingClubOwners.mockResolvedValue(clubOwners);

      const result = await service.findPendingClubOwners();

      expect(result).toEqual(clubOwners);
      expect(repo.findPendingClubOwners).toHaveBeenCalled();
    });
  });
});

// Made with Bob
