import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConflictException, BadRequestException } from '@nestjs/common';
import { SlotsService } from '../slots.service.js';
import { SLOTS_REPO, type ISlotsRepo } from '../repo/slots.repo.js';
import { ClubsService } from '../../clubs/clubs.service.js';
import type { Redis } from 'ioredis';

describe('SlotsService', () => {
  let service: SlotsService;
  let slotsRepo: jest.Mocked<ISlotsRepo>;
  let clubsService: jest.Mocked<ClubsService>;
  let redis: jest.Mocked<Redis>;
  let eventEmitter: jest.Mocked<EventEmitter2>;

  // startUtc: 2026-12-25T09:30:00Z = 14:00 AFT (Asia/Kabul = UTC+4:30)
  const startUtc = new Date('2026-12-25T09:30:00.000Z');
  const endUtc = new Date('2026-12-25T10:30:00.000Z');

  const mockSlot = {
    id: 'slot-1',
    clubId: 'club-1',
    startUtc,
    endUtc,
    priceAfn: '1200.00' as any,
    depositPercent: '0' as any,
    status: 'AVAILABLE' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    club: {
      ownerId: 'owner-1',
      name: 'Test Club',
      status: 'APPROVED',
    },
  };

  const mockClub = {
    id: 'club-1',
    ownerId: 'owner-1',
    name: 'Test Club',
    description: 'Test',
    location: 'Test Location',
    cityId: 'city-1',
    googleMapsLink: null,
    status: 'APPROVED' as const,
    images: [],
    rejectionReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockSlotsRepo: Partial<ISlotsRepo> = {
      create: jest.fn(),
      findById: jest.fn(),
      setStatus: jest.fn(),
      findByClubAndDateRange: jest.fn(),
      findExpiredBooked: jest.fn(),
      findByIds: jest.fn(),
    };

    const mockClubsService: Partial<ClubsService> = {
      getById: jest.fn(),
    };

    const mockRedis: Partial<Redis> = {
      set: jest.fn(),
      del: jest.fn(),
    };

    const mockEventEmitter: Partial<EventEmitter2> = {
      emit: jest.fn(),
    };

    const mockConfigService = {
      getOrThrow: jest.fn().mockReturnValue('Asia/Kabul'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SlotsService,
        { provide: SLOTS_REPO, useValue: mockSlotsRepo },
        { provide: ClubsService, useValue: mockClubsService },
        { provide: 'REDIS', useValue: mockRedis },
        { provide: EventEmitter2, useValue: mockEventEmitter },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<SlotsService>(SlotsService);
    slotsRepo = module.get(SLOTS_REPO);
    clubsService = module.get(ClubsService);
    redis = module.get('REDIS');
    eventEmitter = module.get(EventEmitter2);
  });

  describe('activateSlot', () => {
    it('should convert local time to UTC, create slot, and emit slot.activated', async () => {
      // "2026-12-25 14:00 Asia/Kabul" → "2026-12-25T09:30:00Z"
      const dto = {
        date: '2026-12-25',
        startHour: 14,
        priceAfn: '1200.00',
      };

      clubsService.getById.mockResolvedValue(mockClub);
      slotsRepo.create.mockResolvedValue(mockSlot);

      const result = await service.activateSlot('club-1', 'owner-1', dto);

      expect(clubsService.getById).toHaveBeenCalledWith('club-1');

      // Verify create was called with UTC timestamps (not local hours)
      const createCall = slotsRepo.create.mock.calls[0];
      expect(createCall[0]).toBe('club-1');
      // startUtc should be 09:30 UTC for 14:00 AFT (UTC+4:30)
      expect(createCall[1].getUTCHours()).toBe(9);
      expect(createCall[1].getUTCMinutes()).toBe(30);
      // endUtc should be 1 hour later
      expect(createCall[2].getUTCHours()).toBe(10);
      expect(createCall[2].getUTCMinutes()).toBe(30);
      expect(createCall[3]).toBe('1200.00');

      expect(eventEmitter.emit).toHaveBeenCalledWith('slot.activated', {
        slotId: mockSlot.id,
        clubId: mockSlot.clubId,
        startUtc: mockSlot.startUtc,
      });
      expect(result).toEqual(mockSlot);
    });

    it('should throw BadRequestException when activating a slot in the past', async () => {
      const dto = {
        date: '2020-01-01', // Past date
        startHour: 10,
        priceAfn: '1200.00',
      };

      clubsService.getById.mockResolvedValue(mockClub);

      await expect(
        service.activateSlot('club-1', 'owner-1', dto),
      ).rejects.toThrow(BadRequestException);

      expect(slotsRepo.create).not.toHaveBeenCalled();
    });
  });

  describe('lockSlot', () => {
    it('should lock a slot and emit slot.locked event', async () => {
      slotsRepo.findById.mockResolvedValue(mockSlot);
      redis.set.mockResolvedValue('OK' as any);
      slotsRepo.setStatus.mockResolvedValue({ ...mockSlot, status: 'LOCKED' });

      const result = await service.lockSlot('slot-1');

      expect(slotsRepo.findById).toHaveBeenCalledWith('slot-1');
      expect(redis.set).toHaveBeenCalledWith('slot:lock:slot-1', '1', 'EX', 300, 'NX');
      expect(slotsRepo.setStatus).toHaveBeenCalledWith('slot-1', 'LOCKED');
      expect(eventEmitter.emit).toHaveBeenCalledWith('slot.locked', {
        slotId: 'slot-1',
        clubId: 'club-1',
      });
      expect(result.status).toBe('LOCKED');
    });

    it('should throw ConflictException when Redis lock fails — should NOT update DB', async () => {
      slotsRepo.findById.mockResolvedValue(mockSlot);
      redis.set.mockResolvedValue(null as any); // SETNX returns null when key exists

      await expect(service.lockSlot('slot-1')).rejects.toThrow(ConflictException);

      expect(redis.set).toHaveBeenCalledWith('slot:lock:slot-1', '1', 'EX', 300, 'NX');
      expect(slotsRepo.setStatus).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when slot is not AVAILABLE', async () => {
      slotsRepo.findById.mockResolvedValue({ ...mockSlot, status: 'BOOKED' });

      await expect(service.lockSlot('slot-1')).rejects.toThrow(ConflictException);

      expect(redis.set).not.toHaveBeenCalled();
    });
  });

  describe('autoRelease', () => {
    it('should release expired slots and emit slot.released for each', async () => {
      const expiredSlots = [
        { ...mockSlot, id: 'slot-1', status: 'BOOKED' as const },
        { ...mockSlot, id: 'slot-2', status: 'BOOKED' as const },
      ];

      slotsRepo.findExpiredBooked.mockResolvedValue(expiredSlots);
      slotsRepo.setStatus.mockResolvedValue({ ...mockSlot, status: 'AVAILABLE' });

      const count = await service.autoRelease();

      expect(slotsRepo.findExpiredBooked).toHaveBeenCalled();
      expect(slotsRepo.setStatus).toHaveBeenCalledTimes(2);
      expect(slotsRepo.setStatus).toHaveBeenCalledWith('slot-1', 'AVAILABLE');
      expect(slotsRepo.setStatus).toHaveBeenCalledWith('slot-2', 'AVAILABLE');
      expect(eventEmitter.emit).toHaveBeenCalledTimes(2);
      expect(eventEmitter.emit).toHaveBeenCalledWith('slot.released', {
        slotId: 'slot-1',
        clubId: mockSlot.clubId,
        clubOwnerId: 'owner-1',
        clubName: 'Test Club',
        slotDate: '2026-12-25',
        slotTime: '14:00 – 15:00',
      });
      expect(count).toBe(2);
    });

    it('should return 0 when no expired slots found', async () => {
      slotsRepo.findExpiredBooked.mockResolvedValue([]);

      const count = await service.autoRelease();

      expect(count).toBe(0);
      expect(slotsRepo.setStatus).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
  });

  describe('deactivateSlot', () => {
    it('should throw BadRequestException when trying to deactivate a BOOKED slot', async () => {
      slotsRepo.findById.mockResolvedValue({ ...mockSlot, status: 'BOOKED' });

      await expect(service.deactivateSlot('slot-1', 'owner-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when trying to deactivate a LOCKED slot', async () => {
      slotsRepo.findById.mockResolvedValue({ ...mockSlot, status: 'LOCKED' });

      await expect(service.deactivateSlot('slot-1', 'owner-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('releaseSlotLock', () => {
    it('should delete Redis lock and set status to AVAILABLE', async () => {
      redis.del.mockResolvedValue(1);
      slotsRepo.setStatus.mockResolvedValue({ ...mockSlot, status: 'AVAILABLE' });

      const result = await service.releaseSlotLock('slot-1');

      expect(redis.del).toHaveBeenCalledWith('slot:lock:slot-1');
      expect(slotsRepo.setStatus).toHaveBeenCalledWith('slot-1', 'AVAILABLE');
      expect(eventEmitter.emit).toHaveBeenCalledWith('slot.lock.released', {
        slotId: 'slot-1',
        clubId: mockSlot.clubId,
      });
      expect(result.status).toBe('AVAILABLE');
    });
  });

  describe('markBooked', () => {
    it('should delete Redis lock and set status to BOOKED', async () => {
      redis.del.mockResolvedValue(1);
      slotsRepo.setStatus.mockResolvedValue({ ...mockSlot, status: 'BOOKED' });

      const result = await service.markBooked('slot-1');

      expect(redis.del).toHaveBeenCalledWith('slot:lock:slot-1');
      expect(slotsRepo.setStatus).toHaveBeenCalledWith('slot-1', 'BOOKED');
      expect(eventEmitter.emit).toHaveBeenCalledWith('slot.booked', {
        slotId: 'slot-1',
        clubId: mockSlot.clubId,
      });
      expect(result.status).toBe('BOOKED');
    });
  });
});

// Made with Bob
