import { Test, TestingModule } from '@nestjs/testing';
import { SubscriptionExpiryJob } from '../subscription-expiry.job.js';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service.js';

describe('SubscriptionExpiryJob', () => {
  let job: SubscriptionExpiryJob;
  let mockSubscriptionsService: any;

  beforeEach(async () => {
    mockSubscriptionsService = {
      expireSubscriptions: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionExpiryJob,
        { provide: SubscriptionsService, useValue: mockSubscriptionsService },
      ],
    }).compile();

    job = module.get<SubscriptionExpiryJob>(SubscriptionExpiryJob);
  });

  describe('handleSubscriptionExpiry', () => {
    it('should call subscriptionsService.expireSubscriptions()', async () => {
      mockSubscriptionsService.expireSubscriptions.mockResolvedValue(0);

      await job.handleSubscriptionExpiry();

      expect(mockSubscriptionsService.expireSubscriptions).toHaveBeenCalled();
    });

    it('should log debug when no subscriptions expired', async () => {
      mockSubscriptionsService.expireSubscriptions.mockResolvedValue(0);
      const debugSpy = jest.spyOn(job['logger'], 'debug');

      await job.handleSubscriptionExpiry();

      expect(debugSpy).toHaveBeenCalledWith(
        'No expired subscriptions to process',
      );
    });

    it('should log count when subscriptions are expired', async () => {
      mockSubscriptionsService.expireSubscriptions.mockResolvedValue(3);
      const logSpy = jest.spyOn(job['logger'], 'log');

      await job.handleSubscriptionExpiry();

      expect(logSpy).toHaveBeenCalledWith('Expired 3 subscription(s)');
    });

    it('should catch and log errors without throwing', async () => {
      const error = new Error('Database connection failed');
      mockSubscriptionsService.expireSubscriptions.mockRejectedValue(error);
      const errorSpy = jest.spyOn(job['logger'], 'error');

      await expect(job.handleSubscriptionExpiry()).resolves.not.toThrow();
      expect(errorSpy).toHaveBeenCalledWith(
        'Subscription expiry job failed: Database connection failed',
        error.stack,
      );
    });
  });
});

// Made with Bob