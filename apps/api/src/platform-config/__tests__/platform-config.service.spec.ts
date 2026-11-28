import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PlatformConfigService } from '../platform-config.service.js';
import type { PlatformConfigRepo } from '../repo/platform-config.repo.js';
import { PLATFORM_CONFIG_REPO } from '../repo/platform-config.repo.js';
import type { PlatformConfig } from '../../generated/prisma/index.js';

interface MockRedis {
  get: jest.MockedFunction<(key: string) => Promise<string | null>>;
  setex: jest.MockedFunction<(key: string, ttl: number, value: string) => Promise<'OK'>>;
  del: jest.MockedFunction<(key: string) => Promise<number>>;
}

describe('PlatformConfigService', () => {
  let service: PlatformConfigService;
  let mockRepo: jest.Mocked<PlatformConfigRepo>;
  let mockRedis: MockRedis;

  const mockConfig: PlatformConfig = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    key: 'booking_cut_percent',
    value: '5',
    isActive: true,
    description: 'Platform cut percentage',
    updatedById: null,
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    // Create mock repository
    mockRepo = {
      findAll: jest.fn(),
      findByKey: jest.fn(),
      upsert: jest.fn(),
    };

    // Create mock Redis client
    mockRedis = {
      get: jest.fn(),
      setex: jest.fn(),
      del: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformConfigService,
        {
          provide: PLATFORM_CONFIG_REPO,
          useValue: mockRepo,
        },
        {
          provide: 'REDIS',
          useValue: mockRedis,
        },
      ],
    }).compile();

    service = module.get<PlatformConfigService>(PlatformConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('get', () => {
    it('should return cached config if available', async () => {
      mockRedis.get.mockResolvedValue(JSON.stringify(mockConfig));

      const result = await service.get('booking_cut_percent');

      expect(mockRedis.get).toHaveBeenCalledWith('config:booking_cut_percent');
      expect(mockRepo.findByKey).not.toHaveBeenCalled();
      // JSON.parse round-trips Date → string, so compare serialised form
      expect(result).toEqual(JSON.parse(JSON.stringify(mockConfig)));
    });

    it('should fetch from DB and cache on cache miss', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockRepo.findByKey.mockResolvedValue(mockConfig);

      const result = await service.get('booking_cut_percent');

      expect(mockRedis.get).toHaveBeenCalledWith('config:booking_cut_percent');
      expect(mockRepo.findByKey).toHaveBeenCalledWith('booking_cut_percent');
      expect(mockRedis.setex).toHaveBeenCalledWith(
        'config:booking_cut_percent',
        60,
        JSON.stringify(mockConfig),
      );
      expect(result).toEqual(mockConfig);
    });

    it('should return null if config not found', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockRepo.findByKey.mockResolvedValue(null);

      const result = await service.get('nonexistent');

      expect(result).toBeNull();
      expect(mockRedis.setex).not.toHaveBeenCalled();
    });
  });

  describe('isActive', () => {
    it('should return true if config is active', async () => {
      mockRedis.get.mockResolvedValue(JSON.stringify(mockConfig));

      const result = await service.isActive('booking_cut_percent');

      expect(result).toBe(true);
    });

    it('should return false if config is inactive', async () => {
      const inactiveConfig = { ...mockConfig, isActive: false };
      mockRedis.get.mockResolvedValue(JSON.stringify(inactiveConfig));

      const result = await service.isActive('booking_cut_percent');

      expect(result).toBe(false);
    });

    it('should return false if config not found', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockRepo.findByKey.mockResolvedValue(null);

      const result = await service.isActive('nonexistent');

      expect(result).toBe(false);
    });
  });

  describe('getValue', () => {
    it('should return config value', async () => {
      mockRedis.get.mockResolvedValue(JSON.stringify(mockConfig));

      const result = await service.getValue('booking_cut_percent');

      expect(result).toBe('5');
    });

    it('should throw NotFoundException if config not found', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockRepo.findByKey.mockResolvedValue(null);

      await expect(service.getValue('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('getAll', () => {
    it('should return all configs from DB', async () => {
      const configs = [mockConfig];
      mockRepo.findAll.mockResolvedValue(configs);

      const result = await service.getAll();

      expect(mockRepo.findAll).toHaveBeenCalled();
      expect(result).toEqual(configs);
    });
  });

  describe('set', () => {
    it('should upsert config and invalidate cache', async () => {
      const updatedConfig = { ...mockConfig, value: '10' };
      mockRepo.findByKey.mockResolvedValue(mockConfig);
      mockRepo.upsert.mockResolvedValue(updatedConfig);

      const result = await service.set('booking_cut_percent', '10', true, 'admin-id');

      expect(mockRepo.upsert).toHaveBeenCalledWith('booking_cut_percent', '10', true, 'admin-id');
      expect(mockRedis.del).toHaveBeenCalledWith('config:booking_cut_percent');
      expect(result).toEqual(updatedConfig);
    });

    it('should use existing values if not provided', async () => {
      mockRepo.findByKey.mockResolvedValue(mockConfig);
      mockRepo.upsert.mockResolvedValue(mockConfig);

      await service.set('booking_cut_percent', undefined, undefined, 'admin-id');

      expect(mockRepo.upsert).toHaveBeenCalledWith('booking_cut_percent', '5', true, 'admin-id');
    });

    it('should use defaults if config does not exist', async () => {
      mockRepo.findByKey.mockResolvedValue(null);
      mockRepo.upsert.mockResolvedValue(mockConfig);

      await service.set('new_key', undefined, undefined, 'admin-id');

      expect(mockRepo.upsert).toHaveBeenCalledWith('new_key', '', false, 'admin-id');
    });
  });
});

// Made with Bob
