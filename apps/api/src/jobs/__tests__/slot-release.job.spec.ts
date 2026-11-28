import { Test, TestingModule } from '@nestjs/testing';
import { SlotReleaseJob } from '../slot-release.job.js';
import { SlotsService } from '../../slots/slots.service.js';

describe('SlotReleaseJob', () => {
  let job: SlotReleaseJob;
  let mockSlotsService: any;

  beforeEach(async () => {
    mockSlotsService = {
      autoRelease: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SlotReleaseJob,
        { provide: SlotsService, useValue: mockSlotsService },
      ],
    }).compile();

    job = module.get<SlotReleaseJob>(SlotReleaseJob);
  });

  describe('handleSlotRelease', () => {
    it('should call slotsService.autoRelease()', async () => {
      mockSlotsService.autoRelease.mockResolvedValue(3);

      await job.handleSlotRelease();

      expect(mockSlotsService.autoRelease).toHaveBeenCalled();
    });

    it('should log count when slots are released', async () => {
      mockSlotsService.autoRelease.mockResolvedValue(5);
      const logSpy = jest.spyOn(job['logger'], 'log');

      await job.handleSlotRelease();

      expect(logSpy).toHaveBeenCalledWith('Released 5 expired slot(s)');
    });

    it('should log debug when no slots are released', async () => {
      mockSlotsService.autoRelease.mockResolvedValue(0);
      const debugSpy = jest.spyOn(job['logger'], 'debug');

      await job.handleSlotRelease();

      expect(debugSpy).toHaveBeenCalledWith('No expired slots to release');
    });

    it('should catch and log errors without throwing', async () => {
      const error = new Error('Database connection failed');
      mockSlotsService.autoRelease.mockRejectedValue(error);
      const errorSpy = jest.spyOn(job['logger'], 'error');

      await expect(job.handleSlotRelease()).resolves.not.toThrow();
      expect(errorSpy).toHaveBeenCalledWith(
        'Slot auto-release job failed: Database connection failed',
        error.stack,
      );
    });
  });
});

// Made with Bob