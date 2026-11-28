import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PaymentsService } from '../payments.service.js';
import { HesabPayService } from '../gateways/hesabpay.service.js';
import { EPayService } from '../gateways/epay.service.js';
import { PlatformConfigService } from '../../platform-config/platform-config.service.js';
import { toDecimal } from '../../utils/money.helper.js';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let hesabPayService: jest.Mocked<HesabPayService>;
  let ePayService: jest.Mocked<EPayService>;
  let platformConfigService: jest.Mocked<PlatformConfigService>;

  beforeEach(async () => {
    const mockHesabPayService = {
      initiate: jest.fn(),
      verify: jest.fn(),
    };

    const mockEPayService = {
      initiate: jest.fn(),
      verify: jest.fn(),
    };

    const mockPlatformConfigService = {
      isActive: jest.fn(),
      getValue: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: HesabPayService, useValue: mockHesabPayService },
        { provide: EPayService, useValue: mockEPayService },
        { provide: PlatformConfigService, useValue: mockPlatformConfigService },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
    hesabPayService = module.get(HesabPayService);
    ePayService = module.get(EPayService);
    platformConfigService = module.get(PlatformConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('initiate', () => {
    it('should initiate payment via HesabPay', async () => {
      const amountAfn = toDecimal(1000);
      const bookingId = 'booking-123';
      const callbackUrl = 'http://localhost:3000/bookings/callback/hesabpay';
      const expectedResult = {
        checkoutUrl: 'https://hesabpay.af/checkout/tx-123',
        transactionId: 'tx-123',
      };

      hesabPayService.initiate.mockResolvedValue(expectedResult);

      const result = await service.initiate('hesabpay', amountAfn, bookingId, callbackUrl);

      expect(result).toEqual(expectedResult);
      expect(hesabPayService.initiate).toHaveBeenCalledWith(amountAfn, bookingId, callbackUrl);
    });

    it('should initiate payment via ePay', async () => {
      const amountAfn = toDecimal(1000);
      const bookingId = 'booking-123';
      const callbackUrl = 'http://localhost:3000/bookings/callback/epay';
      const expectedResult = {
        checkoutUrl: 'https://epay.af/pay/tx-456',
        transactionId: 'tx-456',
      };

      ePayService.initiate.mockResolvedValue(expectedResult);

      const result = await service.initiate('epay', amountAfn, bookingId, callbackUrl);

      expect(result).toEqual(expectedResult);
      expect(ePayService.initiate).toHaveBeenCalledWith(amountAfn, bookingId, callbackUrl);
    });
  });

  describe('verify', () => {
    it('should verify payment via HesabPay', async () => {
      const transactionId = 'tx-123';
      const expectedResult = {
        success: true,
        paidAmountAfn: toDecimal(1000),
      };

      hesabPayService.verify.mockResolvedValue(expectedResult);

      const result = await service.verify('hesabpay', transactionId);

      expect(result).toEqual(expectedResult);
      expect(hesabPayService.verify).toHaveBeenCalledWith(transactionId, undefined);
    });

    it('should verify payment via ePay', async () => {
      const transactionId = 'tx-456';
      const expectedResult = {
        success: true,
        paidAmountAfn: toDecimal(1000),
      };

      ePayService.verify.mockResolvedValue(expectedResult);

      const result = await service.verify('epay', transactionId);

      expect(result).toEqual(expectedResult);
      expect(ePayService.verify).toHaveBeenCalledWith(transactionId, undefined);
    });

    it('should throw BadRequestException for invalid gateway', async () => {
      await expect(
        service.verify('invalid-gateway', 'tx-123'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when verification fails', async () => {
      hesabPayService.verify.mockResolvedValue({
        success: false,
        paidAmountAfn: toDecimal(0),
      });

      await expect(service.verify('hesabpay', 'tx-123')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('calculateSplit', () => {
    it('should return zero cut when booking_cut_active is false', async () => {
      const totalAfn = toDecimal(1000);

      platformConfigService.isActive.mockResolvedValue(false);

      const result = await service.calculateSplit(totalAfn);

      expect(result).toEqual({
        platformCutAfn: toDecimal(0),
        clubAmountAfn: totalAfn,
        platformCutPercent: toDecimal(0),
      });
      expect(platformConfigService.isActive).toHaveBeenCalledWith(
        'booking_cut_active',
      );
      expect(platformConfigService.getValue).not.toHaveBeenCalled();
    });

    it('should calculate correct split when booking_cut_active is true', async () => {
      const totalAfn = toDecimal(1000);
      const cutPercent = '5'; // 5%

      platformConfigService.isActive.mockResolvedValue(true);
      platformConfigService.getValue.mockResolvedValue(cutPercent);

      const result = await service.calculateSplit(totalAfn);

      expect(result.platformCutPercent).toEqual(toDecimal(5));
      expect(result.platformCutAfn).toEqual(toDecimal(50)); // 5% of 1000
      expect(result.clubAmountAfn).toEqual(toDecimal(950)); // 1000 - 50
      expect(platformConfigService.isActive).toHaveBeenCalledWith(
        'booking_cut_active',
      );
      expect(platformConfigService.getValue).toHaveBeenCalledWith(
        'booking_cut_percent',
      );
    });

    it('should handle 10% cut correctly', async () => {
      const totalAfn = toDecimal(2000);
      const cutPercent = '10'; // 10%

      platformConfigService.isActive.mockResolvedValue(true);
      platformConfigService.getValue.mockResolvedValue(cutPercent);

      const result = await service.calculateSplit(totalAfn);

      expect(result.platformCutPercent).toEqual(toDecimal(10));
      expect(result.platformCutAfn).toEqual(toDecimal(200)); // 10% of 2000
      expect(result.clubAmountAfn).toEqual(toDecimal(1800)); // 2000 - 200
    });

    it('should handle decimal amounts correctly', async () => {
      const totalAfn = toDecimal('1234.56');
      const cutPercent = '7.5'; // 7.5%

      platformConfigService.isActive.mockResolvedValue(true);
      platformConfigService.getValue.mockResolvedValue(cutPercent);

      const result = await service.calculateSplit(totalAfn);

      expect(result.platformCutPercent).toEqual(toDecimal(7.5));
      expect(result.platformCutAfn).toEqual(toDecimal('92.59')); // 7.5% of 1234.56, rounded to 2 decimals
      expect(result.clubAmountAfn).toEqual(toDecimal('1141.97')); // 1234.56 - 92.59
    });
  });
});

// Made with Bob
