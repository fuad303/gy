import { Test, TestingModule } from '@nestjs/testing';
import { FeeCalculatorService } from '../fee-calculator.service.js';
import { PlatformConfigService } from '../../platform-config/platform-config.service.js';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service.js';
import { toDecimal } from '../../utils/money.helper.js';

describe('FeeCalculatorService', () => {
  let service: FeeCalculatorService;
  let platformConfig: {
    isActive: jest.Mock;
    getValue: jest.Mock;
  };
  let subscriptionsService: {
    hasActiveTier: jest.Mock;
  };

  beforeEach(async () => {
    platformConfig = {
      isActive: jest.fn(),
      getValue: jest.fn(),
    };
    subscriptionsService = {
      hasActiveTier: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FeeCalculatorService,
        { provide: PlatformConfigService, useValue: platformConfig },
        { provide: SubscriptionsService, useValue: subscriptionsService },
      ],
    }).compile();

    service = module.get<FeeCalculatorService>(FeeCalculatorService);
  });

  describe('isProSubscriber', () => {
    it('should delegate to subscriptionsService.hasActiveTier with PRO', async () => {
      subscriptionsService.hasActiveTier.mockResolvedValue(true);

      const result = await service.isProSubscriber('user-1');

      expect(result).toBe(true);
      expect(subscriptionsService.hasActiveTier).toHaveBeenCalledWith(
        'user-1',
        'PRO',
      );
    });
  });

  describe('calculateUserFee', () => {
    const base = toDecimal(1000);

    it('should return zero fee when user_fee_active is false', async () => {
      platformConfig.isActive.mockResolvedValue(false);

      const result = await service.calculateUserFee('user-1', base);

      expect(result.feeAfn.toString()).toBe('0');
      expect(result.waived).toBe(true);
      expect(platformConfig.getValue).not.toHaveBeenCalled();
    });

    it('should waive fee for PRO subscribers but return config snapshot', async () => {
      platformConfig.isActive.mockResolvedValue(true);
      subscriptionsService.hasActiveTier.mockResolvedValue(true);
      platformConfig.getValue
        .mockResolvedValueOnce('PERCENTAGE') // user_fee_type
        .mockResolvedValueOnce('5'); // user_fee_value

      const result = await service.calculateUserFee('pro-user', base);

      expect(result.feeAfn.toString()).toBe('0');
      expect(result.waived).toBe(true);
      expect(result.feeType).toBe('PERCENTAGE');
      expect(result.feeValue.toString()).toBe('5');
    });

    it('should calculate FLAT fee for non-PRO users', async () => {
      platformConfig.isActive.mockResolvedValue(true);
      subscriptionsService.hasActiveTier.mockResolvedValue(false);
      platformConfig.getValue
        .mockResolvedValueOnce('FLAT')
        .mockResolvedValueOnce('50');

      const result = await service.calculateUserFee('user-1', base);

      expect(result.feeAfn.toString()).toBe('50');
      expect(result.waived).toBe(false);
      expect(result.feeType).toBe('FLAT');
      expect(result.feeValue.toString()).toBe('50');
    });

    it('should calculate PERCENTAGE fee for non-PRO users', async () => {
      platformConfig.isActive.mockResolvedValue(true);
      subscriptionsService.hasActiveTier.mockResolvedValue(false);
      platformConfig.getValue
        .mockResolvedValueOnce('PERCENTAGE')
        .mockResolvedValueOnce('5');

      const result = await service.calculateUserFee('user-1', base);

      expect(result.feeAfn.toString()).toBe('50'); // 5% of 1000
      expect(result.waived).toBe(false);
    });
  });

  describe('calculateClubCut', () => {
    it('should return zero when club.cutActive is false', () => {
      const result = service.calculateClubCut(
        {
          cutType: 'PERCENTAGE',
          cutValue: toDecimal(10),
          cutActive: false,
        },
        toDecimal(1000),
      );

      expect(result.cutAfn.toString()).toBe('0');
    });

    it('should calculate PERCENTAGE cut when active', () => {
      const result = service.calculateClubCut(
        {
          cutType: 'PERCENTAGE',
          cutValue: toDecimal(10),
          cutActive: true,
        },
        toDecimal(1000),
      );

      expect(result.cutAfn.toString()).toBe('100');
    });

    it('should calculate FLAT cut when active', () => {
      const result = service.calculateClubCut(
        {
          cutType: 'FLAT',
          cutValue: toDecimal(75),
          cutActive: true,
        },
        toDecimal(1000),
      );

      expect(result.cutAfn.toString()).toBe('75');
    });
  });

  describe('isOnlinePaymentEnabled / isSubscriptionActive', () => {
    it('should delegate to platformConfig.isActive', async () => {
      platformConfig.isActive.mockResolvedValue(true);

      await expect(service.isOnlinePaymentEnabled()).resolves.toBe(true);
      await expect(service.isSubscriptionActive()).resolves.toBe(true);
      expect(platformConfig.isActive).toHaveBeenCalledWith(
        'online_payment_active',
      );
      expect(platformConfig.isActive).toHaveBeenCalledWith(
        'subscription_active',
      );
    });
  });

  describe('getSubscriptionPrice', () => {
    it('should return configured price as Decimal', async () => {
      platformConfig.getValue.mockResolvedValue('299');

      const result = await service.getSubscriptionPrice();

      expect(result.toString()).toBe('299');
      expect(platformConfig.getValue).toHaveBeenCalledWith(
        'subscription_price_afn',
      );
    });
  });
});

// Made with Bob
