import { Test, TestingModule } from '@nestjs/testing';
import { InPersonBookingExpiryJob } from '../inperson-booking-expiry.job.js';
import { BookingsService } from '../../bookings/bookings.service.js';
import { toDecimal } from '../../utils/money.helper.js';

describe('InPersonBookingExpiryJob', () => {
  let job: InPersonBookingExpiryJob;
  let mockBookingsService: any;

  const mockExpiredBooking = {
    id: 'booking-1',
    slotId: 'slot-1',
    playerId: 'player-1',
    paymentMethod: 'IN_PERSON',
    paymentStatus: 'PENDING',
    totalAfn: toDecimal(1000),
    platformCutPercent: toDecimal(5),
    platformCutAfn: toDecimal(50),
    clubAmountAfn: toDecimal(950),
    createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000), // 25 hours ago
    slot: {
      id: 'slot-1',
      clubId: 'club-1',
      startUtc: new Date(),
      club: {
        id: 'club-1',
        ownerId: 'owner-1',
        status: 'APPROVED',
      },
    },
  };

  beforeEach(async () => {
    mockBookingsService = {
      getExpiredInPersonBookings: jest.fn(),
      cancelBooking: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InPersonBookingExpiryJob,
        { provide: BookingsService, useValue: mockBookingsService },
      ],
    }).compile();

    job = module.get<InPersonBookingExpiryJob>(InPersonBookingExpiryJob);
  });

  describe('handleInPersonExpiry', () => {
    it('should call bookingsService.getExpiredInPersonBookings()', async () => {
      mockBookingsService.getExpiredInPersonBookings.mockResolvedValue([]);

      await job.handleInPersonExpiry();

      expect(mockBookingsService.getExpiredInPersonBookings).toHaveBeenCalled();
    });

    it('should log debug when no expired bookings found', async () => {
      mockBookingsService.getExpiredInPersonBookings.mockResolvedValue([]);
      const debugSpy = jest.spyOn(job['logger'], 'debug');

      await job.handleInPersonExpiry();

      expect(debugSpy).toHaveBeenCalledWith(
        'No expired in-person bookings to cancel',
      );
    });

    it('should cancel expired bookings using system actor', async () => {
      mockBookingsService.getExpiredInPersonBookings.mockResolvedValue([mockExpiredBooking]);
      mockBookingsService.cancelBooking.mockResolvedValue({
        ...mockExpiredBooking,
        paymentStatus: 'CANCELLED',
      });

      await job.handleInPersonExpiry();

      expect(mockBookingsService.cancelBooking).toHaveBeenCalledWith(
        'booking-1',
        'system',
        'ADMIN',
      );
    });

    it('should log success count', async () => {
      mockBookingsService.getExpiredInPersonBookings.mockResolvedValue([
        mockExpiredBooking,
        { ...mockExpiredBooking, id: 'booking-2' },
      ]);
      mockBookingsService.cancelBooking.mockResolvedValue({
        ...mockExpiredBooking,
        paymentStatus: 'CANCELLED',
      });
      const logSpy = jest.spyOn(job['logger'], 'log');

      await job.handleInPersonExpiry();

      expect(logSpy).toHaveBeenCalledWith(
        'Cancelled 2 expired in-person booking(s)',
      );
    });

    it('should continue processing if one cancellation fails', async () => {
      mockBookingsService.getExpiredInPersonBookings.mockResolvedValue([
        mockExpiredBooking,
        { ...mockExpiredBooking, id: 'booking-2' },
      ]);
      mockBookingsService.cancelBooking
        .mockRejectedValueOnce(new Error('Cancellation failed'))
        .mockResolvedValueOnce({
          ...mockExpiredBooking,
          paymentStatus: 'CANCELLED',
        });
      const errorSpy = jest.spyOn(job['logger'], 'error');
      const logSpy = jest.spyOn(job['logger'], 'log');

      await job.handleInPersonExpiry();

      expect(errorSpy).toHaveBeenCalledWith(
        'Failed to cancel booking booking-1: Cancellation failed',
      );
      expect(logSpy).toHaveBeenCalledWith(
        'Cancelled 1 expired in-person booking(s), 1 failed',
      );
    });

    it('should catch and log errors without throwing', async () => {
      const error = new Error('Database connection failed');
      mockBookingsService.getExpiredInPersonBookings.mockRejectedValue(error);
      const errorSpy = jest.spyOn(job['logger'], 'error');

      await expect(job.handleInPersonExpiry()).resolves.not.toThrow();
      expect(errorSpy).toHaveBeenCalledWith(
        'In-person booking expiry job failed: Database connection failed',
        error.stack,
      );
    });
  });
});

// Made with Bob