import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BookingsService } from '../bookings.service.js';
import { BOOKINGS_REPO } from '../repo/bookings.repo.js';
import { SlotsService } from '../../slots/slots.service.js';
import { PaymentsService } from '../../payments/payments.service.js';
import { ClubsService } from '../../clubs/clubs.service.js';
import { FeeCalculatorService } from '../../fee-calculator/fee-calculator.service.js';
import { ArLedgerService } from '../../ar-ledger/ar-ledger.service.js';
import { toDecimal } from '../../utils/money.helper.js';

describe('BookingsService', () => {
  let service: BookingsService;
  let mockRepo: any;
  let mockSlotsService: any;
  let mockPaymentsService: any;
  let mockClubsService: any;
  let mockFeeCalculator: any;
  let mockArLedger: any;
  let mockConfigService: any;
  let mockEventEmitter: any;

  const mockSlot = {
    id: 'slot-1',
    clubId: 'club-1',
    startUtc: new Date('2026-07-10T10:00:00Z'),
    endUtc: new Date('2026-07-10T11:00:00Z'),
    priceAfn: toDecimal(1000),
    depositPercent: toDecimal(0),
    status: 'AVAILABLE',
    club: {
      id: 'club-1',
      ownerId: 'owner-1',
      name: 'Test Club',
      status: 'APPROVED',
      bookingApprovalMode: 'AUTO',
      cutType: 'PERCENTAGE',
      cutValue: toDecimal(10),
      cutActive: true,
    },
  };

  const mockBooking = {
    id: 'booking-1',
    slotId: 'slot-1',
    playerId: 'player-1',
    paymentMethod: 'ONLINE',
    paymentStatus: 'PENDING',
    approvalStatus: 'NOT_REQUIRED',
    totalAfn: toDecimal(1050),
    clubCutAfn: toDecimal(100),
    userFeeAfn: toDecimal(50),
    gatewayName: 'hesabpay',
    gatewayTransactionId: 'txn-123',
    slot: mockSlot,
    player: { id: 'player-1', name: 'Player', email: 'p@test.com' },
  };

  beforeEach(async () => {
    mockRepo = {
      create: jest.fn(),
      findById: jest.fn(),
      findByPlayer: jest.fn(),
      findByClub: jest.fn(),
      findAll: jest.fn(),
      findByGatewayTransactionId: jest.fn(),
      setPaymentStatus: jest.fn(),
      confirmInPerson: jest.fn(),
      cancel: jest.fn(),
      findFutureConfirmedByPlayer: jest.fn(),
      findExpiredInPerson: jest.fn(),
      setApprovalStatus: jest.fn(),
      findPendingApprovalByClub: jest.fn(),
    };

    mockSlotsService = {
      getById: jest.fn(),
      lockSlot: jest.fn(),
      releaseSlotLock: jest.fn(),
      markBooked: jest.fn(),
    };

    mockPaymentsService = {
      initiate: jest.fn(),
      verify: jest.fn(),
    };

    mockClubsService = {
      getById: jest.fn(),
    };

    mockFeeCalculator = {
      calculateClubCut: jest.fn().mockResolvedValue({ cutAfn: toDecimal(100) }),
      calculateUserFee: jest.fn().mockResolvedValue({
        feeAfn: toDecimal(50),
        waived: false,
        feeType: 'FLAT',
        feeValue: toDecimal(50),
      }),
    };

    mockArLedger = {
      createEntry: jest.fn(),
    };

    mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'PLATFORM_TIMEZONE') return 'Asia/Kabul';
        if (key === 'API_BASE_URL') return 'http://localhost:3000';
        return undefined;
      }),
      getOrThrow: jest.fn((key: string) => {
        if (key === 'PLATFORM_TIMEZONE') return 'Asia/Kabul';
        return undefined;
      }),
    };

    mockEventEmitter = {
      emit: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: BOOKINGS_REPO, useValue: mockRepo },
        { provide: SlotsService, useValue: mockSlotsService },
        { provide: PaymentsService, useValue: mockPaymentsService },
        { provide: ClubsService, useValue: mockClubsService },
        { provide: FeeCalculatorService, useValue: mockFeeCalculator },
        { provide: ArLedgerService, useValue: mockArLedger },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: EventEmitter2, useValue: mockEventEmitter },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
  });

  describe('createBooking', () => {
    it('should throw BadRequestException if gateway not provided for ONLINE payment', async () => {
      const dto = {
        slotId: 'slot-1',
        paymentMethod: 'ONLINE' as const,
      };

      await expect(service.createBooking('player-1', dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if slot is not AVAILABLE', async () => {
      mockSlotsService.getById.mockResolvedValue({
        ...mockSlot,
        status: 'BOOKED',
      });

      const dto = {
        slotId: 'slot-1',
        paymentMethod: 'ONLINE' as const,
        gateway: 'hesabpay' as const,
      };

      await expect(service.createBooking('player-1', dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if club is not APPROVED', async () => {
      mockSlotsService.getById.mockResolvedValue({
        ...mockSlot,
        club: { ...mockSlot.club, status: 'PENDING' },
      });

      const dto = {
        slotId: 'slot-1',
        paymentMethod: 'ONLINE' as const,
        gateway: 'hesabpay' as const,
      };

      await expect(service.createBooking('player-1', dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should create ONLINE booking and return checkout URL', async () => {
      mockSlotsService.getById.mockResolvedValue(mockSlot);
      mockSlotsService.lockSlot.mockResolvedValue(mockSlot);
      mockRepo.create.mockResolvedValue(mockBooking);
      mockPaymentsService.initiate.mockResolvedValue({
        checkoutUrl: 'https://gateway.com/checkout',
        transactionId: 'txn-123',
      });
      mockRepo.setPaymentStatus.mockResolvedValue(mockBooking);

      const dto = {
        slotId: 'slot-1',
        paymentMethod: 'ONLINE' as const,
        gateway: 'hesabpay' as const,
      };

      const result = await service.createBooking('player-1', dto);

      expect(result.checkoutUrl).toBe('https://gateway.com/checkout');
      expect(mockSlotsService.lockSlot).toHaveBeenCalledWith('slot-1');
      expect(mockFeeCalculator.calculateClubCut).toHaveBeenCalled();
      expect(mockFeeCalculator.calculateUserFee).toHaveBeenCalledWith(
        'player-1',
        mockSlot.priceAfn,
      );
      expect(mockPaymentsService.initiate).toHaveBeenCalledWith(
        'hesabpay',
        toDecimal(1050), // amountPaidOnline (1000) + userFee (50)
        'booking-1',
        'http://localhost:3000/bookings/callback/hesabpay',
      );
    });

    it('should create IN_PERSON booking and emit pending_payment event', async () => {
      mockSlotsService.getById.mockResolvedValue(mockSlot);
      mockSlotsService.lockSlot.mockResolvedValue(mockSlot);
      mockRepo.create.mockResolvedValue({
        ...mockBooking,
        paymentMethod: 'IN_PERSON',
      });

      const dto = {
        slotId: 'slot-1',
        paymentMethod: 'IN_PERSON' as const,
      };

      const result = await service.createBooking('player-1', dto);

      expect(result.booking).toBeDefined();
      expect(result.checkoutUrl).toBeUndefined();
      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          paymentMethod: 'IN_PERSON',
          totalAfn: mockSlot.priceAfn,
        }),
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'booking.pending_payment',
        expect.any(Object),
      );
    });

    it('should create PENDING_APPROVAL booking without locking slot in MANUAL mode', async () => {
      mockSlotsService.getById.mockResolvedValue({
        ...mockSlot,
        club: { ...mockSlot.club, bookingApprovalMode: 'MANUAL' },
      });
      mockRepo.create.mockResolvedValue({
        ...mockBooking,
        approvalStatus: 'PENDING_APPROVAL',
      });

      const dto = {
        slotId: 'slot-1',
        paymentMethod: 'IN_PERSON' as const,
      };

      const result = await service.createBooking('player-1', dto);

      expect(result.booking.approvalStatus).toBe('PENDING_APPROVAL');
      expect(mockSlotsService.lockSlot).not.toHaveBeenCalled();
      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ approvalStatus: 'PENDING_APPROVAL' }),
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'booking.approval_requested',
        expect.any(Object),
      );
    });

    it('should release slot lock on error', async () => {
      mockSlotsService.getById.mockResolvedValue(mockSlot);
      mockSlotsService.lockSlot.mockResolvedValue(mockSlot);
      mockRepo.create.mockRejectedValue(new Error('DB error'));

      const dto = {
        slotId: 'slot-1',
        paymentMethod: 'IN_PERSON' as const,
      };

      await expect(service.createBooking('player-1', dto)).rejects.toThrow();
      expect(mockSlotsService.releaseSlotLock).toHaveBeenCalledWith('slot-1');
    });
  });

  describe('approveBooking', () => {
    it('should throw BadRequestException if booking is not PENDING_APPROVAL', async () => {
      mockRepo.findById.mockResolvedValue({
        ...mockBooking,
        approvalStatus: 'APPROVED',
      });

      await expect(
        service.approveBooking('booking-1', 'owner-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if not club owner', async () => {
      mockRepo.findById.mockResolvedValue({
        ...mockBooking,
        approvalStatus: 'PENDING_APPROVAL',
      });

      await expect(
        service.approveBooking('booking-1', 'wrong-owner'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should approve IN_PERSON booking and emit booking.approved', async () => {
      const pending = {
        ...mockBooking,
        paymentMethod: 'IN_PERSON',
        approvalStatus: 'PENDING_APPROVAL',
      };
      mockRepo.findById.mockResolvedValue(pending);
      mockSlotsService.getById.mockResolvedValue(mockSlot);
      mockSlotsService.lockSlot.mockResolvedValue(mockSlot);
      mockRepo.setApprovalStatus.mockResolvedValue({
        ...pending,
        approvalStatus: 'APPROVED',
      });

      const result = await service.approveBooking('booking-1', 'owner-1');

      expect(result.booking.approvalStatus).toBe('APPROVED');
      expect(mockSlotsService.lockSlot).toHaveBeenCalledWith('slot-1');
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'booking.approved',
        expect.objectContaining({ paymentMethod: 'IN_PERSON' }),
      );
    });

    it('should approve ONLINE booking and return checkout URL', async () => {
      const pending = {
        ...mockBooking,
        approvalStatus: 'PENDING_APPROVAL',
      };
      mockRepo.findById.mockResolvedValue(pending);
      mockSlotsService.getById.mockResolvedValue(mockSlot);
      mockSlotsService.lockSlot.mockResolvedValue(mockSlot);
      mockRepo.setApprovalStatus.mockResolvedValue({
        ...pending,
        approvalStatus: 'APPROVED',
      });
      mockPaymentsService.initiate.mockResolvedValue({
        checkoutUrl: 'https://gateway.com/checkout',
        transactionId: 'txn-456',
      });
      mockRepo.setPaymentStatus.mockResolvedValue(pending);

      const result = await service.approveBooking('booking-1', 'owner-1');

      expect(result.checkoutUrl).toBe('https://gateway.com/checkout');
      expect(mockPaymentsService.initiate).toHaveBeenCalledWith(
        'hesabpay',
        pending.totalAfn,
        'booking-1',
        'http://localhost:3000/bookings/callback/hesabpay',
      );
    });
  });

  describe('rejectBooking', () => {
    it('should reject PENDING_APPROVAL booking and emit booking.cancelled', async () => {
      const pending = {
        ...mockBooking,
        approvalStatus: 'PENDING_APPROVAL',
      };
      mockRepo.findById.mockResolvedValue(pending);
      mockRepo.setApprovalStatus.mockResolvedValue({
        ...pending,
        approvalStatus: 'REJECTED',
      });

      const result = await service.rejectBooking('booking-1', 'owner-1');

      expect(result.approvalStatus).toBe('REJECTED');
      expect(mockRepo.setApprovalStatus).toHaveBeenCalledWith(
        'booking-1',
        'REJECTED',
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'booking.cancelled',
        expect.objectContaining({ cancelledBy: 'club_owner' }),
      );
      // Slot was never locked for PENDING_APPROVAL bookings
      expect(mockSlotsService.releaseSlotLock).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if not PENDING_APPROVAL', async () => {
      mockRepo.findById.mockResolvedValue({
        ...mockBooking,
        approvalStatus: 'APPROVED',
      });

      await expect(
        service.rejectBooking('booking-1', 'owner-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('handlePaymentCallback', () => {
    it('should mark booking PAID and slot BOOKED on successful verification', async () => {
      mockPaymentsService.verify.mockResolvedValue({
        success: true,
        paidAmountAfn: toDecimal(1050),
      });
      mockRepo.findByGatewayTransactionId.mockResolvedValue(mockBooking);
      mockRepo.setPaymentStatus.mockResolvedValue({
        ...mockBooking,
        paymentStatus: 'PAID',
      });

      const result = await service.handlePaymentCallback(
        'hesabpay',
        'txn-123',
      );

      expect(result.paymentStatus).toBe('PAID');
      expect(mockSlotsService.markBooked).toHaveBeenCalledWith('slot-1');
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'payment.received',
        expect.any(Object),
      );
    });

    it('should find booking by bookingIdHint when provided', async () => {
      mockPaymentsService.verify.mockResolvedValue({
        success: true,
        paidAmountAfn: null,
      });
      mockRepo.findById.mockResolvedValue(mockBooking);
      mockRepo.setPaymentStatus.mockResolvedValue({
        ...mockBooking,
        paymentStatus: 'PAID',
      });

      await service.handlePaymentCallback(
        'hesabpay',
        'pay-tx-999',
        { success: true, transaction_id: 'pay-tx-999' },
        'booking-1',
      );

      expect(mockRepo.findById).toHaveBeenCalledWith('booking-1');
      expect(mockRepo.findByGatewayTransactionId).not.toHaveBeenCalled();
    });

    it('should extract transaction id from string payload', async () => {
      mockPaymentsService.verify.mockResolvedValue({
        success: true,
        paidAmountAfn: null,
      });
      mockRepo.findById.mockResolvedValue(mockBooking);
      mockRepo.setPaymentStatus.mockResolvedValue({
        ...mockBooking,
        paymentStatus: 'PAID',
      });

      await service.handlePaymentCallback(
        'hesabpay',
        undefined,
        JSON.stringify({ success: true, transaction_id: 'tx-from-payload' }),
        'booking-1',
      );

      expect(mockPaymentsService.verify).toHaveBeenCalledWith(
        'hesabpay',
        'tx-from-payload',
        expect.any(String),
      );
    });

    it('should throw BadRequestException when verification fails', async () => {
      mockPaymentsService.verify.mockResolvedValue({
        success: false,
        paidAmountAfn: null,
      });

      await expect(
        service.handlePaymentCallback('hesabpay', 'txn-123'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when booking not found', async () => {
      mockPaymentsService.verify.mockResolvedValue({
        success: true,
        paidAmountAfn: null,
      });
      mockRepo.findByGatewayTransactionId.mockResolvedValue(null);

      await expect(
        service.handlePaymentCallback('hesabpay', 'unknown-tx'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException on amount mismatch', async () => {
      mockPaymentsService.verify.mockResolvedValue({
        success: true,
        paidAmountAfn: toDecimal(500),
      });
      mockRepo.findByGatewayTransactionId.mockResolvedValue(mockBooking);

      await expect(
        service.handlePaymentCallback('epay', 'txn-123'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('confirmInPerson', () => {
    it('should throw BadRequestException if not IN_PERSON booking', async () => {
      mockRepo.findById.mockResolvedValue(mockBooking);

      await expect(
        service.confirmInPerson('booking-1', 'owner-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if not PENDING status', async () => {
      mockRepo.findById.mockResolvedValue({
        ...mockBooking,
        paymentMethod: 'IN_PERSON',
        paymentStatus: 'PAID',
      });

      await expect(
        service.confirmInPerson('booking-1', 'owner-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if not club owner', async () => {
      mockRepo.findById.mockResolvedValue({
        ...mockBooking,
        paymentMethod: 'IN_PERSON',
        paymentStatus: 'PENDING',
      });

      await expect(
        service.confirmInPerson('booking-1', 'wrong-owner'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should confirm in-person payment, create AR entry and emit event', async () => {
      const inPerson = {
        ...mockBooking,
        paymentMethod: 'IN_PERSON',
        paymentStatus: 'PENDING',
        clubCutAfn: toDecimal(100),
        userFeeAfn: toDecimal(50),
      };
      mockRepo.findById.mockResolvedValue(inPerson);
      mockRepo.confirmInPerson.mockResolvedValue({
        ...inPerson,
        paymentStatus: 'PAID',
      });

      const result = await service.confirmInPerson('booking-1', 'owner-1');

      expect(result.paymentStatus).toBe('PAID');
      expect(mockSlotsService.markBooked).toHaveBeenCalledWith('slot-1');
      // AR entry created for club cut + user fee
      expect(mockArLedger.createEntry).toHaveBeenCalledWith(
        'club-1',
        'booking-1',
        toDecimal(100),
        toDecimal(50),
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'payment.inperson.confirmed',
        expect.any(Object),
      );
    });

    it('should not create AR entry when fees are zero', async () => {
      const inPerson = {
        ...mockBooking,
        paymentMethod: 'IN_PERSON',
        paymentStatus: 'PENDING',
        clubCutAfn: toDecimal(0),
        userFeeAfn: toDecimal(0),
      };
      mockRepo.findById.mockResolvedValue(inPerson);
      mockRepo.confirmInPerson.mockResolvedValue(inPerson);

      await service.confirmInPerson('booking-1', 'owner-1');

      expect(mockArLedger.createEntry).not.toHaveBeenCalled();
    });
  });

  describe('cancelBooking', () => {
    it('should throw BadRequestException if already cancelled', async () => {
      mockRepo.findById.mockResolvedValue({
        ...mockBooking,
        paymentStatus: 'CANCELLED',
      });

      await expect(
        service.cancelBooking('booking-1', 'player-1', 'PLAYER'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException if not authorized', async () => {
      mockRepo.findById.mockResolvedValue(mockBooking);

      await expect(
        service.cancelBooking('booking-1', 'wrong-user', 'PLAYER'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow player to cancel their own booking', async () => {
      mockRepo.findById.mockResolvedValue(mockBooking);
      mockRepo.cancel.mockResolvedValue({
        ...mockBooking,
        paymentStatus: 'CANCELLED',
      });

      const result = await service.cancelBooking('booking-1', 'player-1', 'PLAYER');

      expect(result.paymentStatus).toBe('CANCELLED');
      expect(mockSlotsService.releaseSlotLock).toHaveBeenCalledWith('slot-1');
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'booking.cancelled',
        expect.objectContaining({ cancelledBy: 'player' }),
      );
    });

    it('should allow club owner to cancel booking', async () => {
      mockRepo.findById.mockResolvedValue(mockBooking);
      mockRepo.cancel.mockResolvedValue({
        ...mockBooking,
        paymentStatus: 'CANCELLED',
      });

      const result = await service.cancelBooking('booking-1', 'owner-1', 'CLUB_OWNER');

      expect(result.paymentStatus).toBe('CANCELLED');
    });

    it('should allow admin to cancel any booking', async () => {
      mockRepo.findById.mockResolvedValue(mockBooking);
      mockRepo.cancel.mockResolvedValue({
        ...mockBooking,
        paymentStatus: 'CANCELLED',
      });

      const result = await service.cancelBooking('booking-1', 'admin-1', 'ADMIN');

      expect(result.paymentStatus).toBe('CANCELLED');
    });
  });

  describe('getMyBookings', () => {
    it('should return player bookings', async () => {
      mockRepo.findByPlayer.mockResolvedValue([mockBooking]);

      const result = await service.getMyBookings('player-1');

      expect(result).toHaveLength(1);
      expect(mockRepo.findByPlayer).toHaveBeenCalledWith('player-1');
    });
  });

  describe('getClubBookings', () => {
    it('should return club bookings for owner', async () => {
      mockClubsService.getById.mockResolvedValue({
        id: 'club-1',
        ownerId: 'owner-1',
      });
      mockRepo.findByClub.mockResolvedValue([mockBooking]);

      const result = await service.getClubBookings('club-1', 'owner-1');

      expect(result).toHaveLength(1);
      expect(mockClubsService.getById).toHaveBeenCalledWith('club-1');
      expect(mockRepo.findByClub).toHaveBeenCalledWith('club-1');
    });

    it('should throw ForbiddenException if not club owner', async () => {
      mockClubsService.getById.mockResolvedValue({
        id: 'club-1',
        ownerId: 'owner-1',
      });

      await expect(
        service.getClubBookings('club-1', 'wrong-owner'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getById', () => {
    it('should return booking for player who made it', async () => {
      mockRepo.findById.mockResolvedValue(mockBooking);

      const result = await service.getById('booking-1', 'player-1', 'PLAYER');

      expect(result).toEqual(mockBooking);
    });

    it('should return booking for club owner', async () => {
      mockRepo.findById.mockResolvedValue(mockBooking);

      const result = await service.getById('booking-1', 'owner-1', 'CLUB_OWNER');

      expect(result).toEqual(mockBooking);
    });

    it('should return booking for admin', async () => {
      mockRepo.findById.mockResolvedValue(mockBooking);

      const result = await service.getById('booking-1', 'other-user', 'ADMIN');

      expect(result).toEqual(mockBooking);
    });

    it('should throw ForbiddenException for unauthorized user', async () => {
      mockRepo.findById.mockResolvedValue(mockBooking);

      await expect(
        service.getById('booking-1', 'other-user', 'PLAYER'),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});

// Made with Bob
