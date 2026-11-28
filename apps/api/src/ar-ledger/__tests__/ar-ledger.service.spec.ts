import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ArLedgerService } from '../ar-ledger.service.js';
import type { IArLedgerRepo } from '../repo/ar-ledger.repo.js';
import { AR_LEDGER_REPO } from '../repo/ar-ledger.repo.js';
import { toDecimal } from '../../utils/money.helper.js';
import type { ClubArEntry, ClubArPayment } from '../../generated/prisma/client.js';

describe('ArLedgerService', () => {
  let service: ArLedgerService;
  let repo: jest.Mocked<IArLedgerRepo>;

  const makeEntry = (overrides: Partial<ClubArEntry> = {}): ClubArEntry =>
    ({
      id: 'entry-1',
      clubId: 'club-1',
      bookingId: 'booking-1',
      clubCutAfn: toDecimal(100),
      userFeeAfn: toDecimal(50),
      totalOwedAfn: toDecimal(150),
      paidAfn: toDecimal(0),
      remainingAfn: toDecimal(150),
      settledAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    }) as ClubArEntry;

  beforeEach(async () => {
    repo = {
      createEntry: jest.fn(),
      findByBookingId: jest.fn(),
      findUnsettledByClub: jest.fn(),
      findAllByClub: jest.fn(),
      updatePayment: jest.fn(),
      createPayment: jest.fn(),
      findPaymentsByClub: jest.fn(),
      recordPaymentTransaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ArLedgerService,
        { provide: AR_LEDGER_REPO, useValue: repo },
      ],
    }).compile();

    service = module.get<ArLedgerService>(ArLedgerService);
  });

  describe('createEntry', () => {
    it('should create an entry when total owed is positive', async () => {
      const entry = makeEntry();
      repo.createEntry.mockResolvedValue(entry);

      const result = await service.createEntry(
        'club-1',
        'booking-1',
        toDecimal(100),
        toDecimal(50),
      );

      expect(result).toBe(entry);
      expect(repo.createEntry).toHaveBeenCalledWith({
        clubId: 'club-1',
        bookingId: 'booking-1',
        clubCutAfn: toDecimal(100),
        userFeeAfn: toDecimal(50),
      });
    });

    it('should reject when total owed is zero', async () => {
      await expect(
        service.createEntry('club-1', 'booking-1', toDecimal(0), toDecimal(0)),
      ).rejects.toThrow(BadRequestException);
      expect(repo.createEntry).not.toHaveBeenCalled();
    });

    it('should reject when total owed is negative', async () => {
      await expect(
        service.createEntry(
          'club-1',
          'booking-1',
          toDecimal(-10),
          toDecimal(0),
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('recordPayment', () => {
    const payment = { id: 'pay-1' } as ClubArPayment;

    it('should reject non-positive amounts', async () => {
      await expect(
        service.recordPayment('club-1', toDecimal(0), 'admin-1'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.recordPayment('club-1', toDecimal(-5), 'admin-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject when club has no unsettled entries', async () => {
      repo.findUnsettledByClub.mockResolvedValue([]);

      await expect(
        service.recordPayment('club-1', toDecimal(100), 'admin-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should fully settle a single entry with exact payment', async () => {
      const entry = makeEntry();
      repo.findUnsettledByClub.mockResolvedValue([entry]);
      repo.recordPaymentTransaction.mockResolvedValue({
        payment,
        updatedEntries: [entry],
      });

      const result = await service.recordPayment(
        'club-1',
        toDecimal(150),
        'admin-1',
        'cash',
      );

      expect(result).toBe(payment);
      expect(repo.recordPaymentTransaction).toHaveBeenCalledWith(
        {
          clubId: 'club-1',
          amountAfn: toDecimal(150),
          recordedById: 'admin-1',
          note: 'cash',
        },
        [
          {
            entryId: 'entry-1',
            newPaidAfn: toDecimal(150),
            newRemainingAfn: toDecimal(0),
          },
        ],
      );
    });

    it('should partially pay oldest entry first', async () => {
      const old = makeEntry({
        id: 'entry-old',
        remainingAfn: toDecimal(100),
        paidAfn: toDecimal(50),
        totalOwedAfn: toDecimal(150),
      });
      const recent = makeEntry({
        id: 'entry-new',
        bookingId: 'booking-2',
        remainingAfn: toDecimal(200),
        paidAfn: toDecimal(0),
        totalOwedAfn: toDecimal(200),
      });
      repo.findUnsettledByClub.mockResolvedValue([old, recent]);
      repo.recordPaymentTransaction.mockResolvedValue({
        payment,
        updatedEntries: [old, recent],
      });

      await service.recordPayment('club-1', toDecimal(120), 'admin-1');

      const [, updates] = repo.recordPaymentTransaction.mock.calls[0];
      expect(updates).toEqual([
        {
          entryId: 'entry-old',
          newPaidAfn: toDecimal(150),
          newRemainingAfn: toDecimal(0),
        },
        {
          entryId: 'entry-new',
          newPaidAfn: toDecimal(20),
          newRemainingAfn: toDecimal(180),
        },
      ]);
    });

    it('should ignore overpayment beyond total balance', async () => {
      const entry = makeEntry();
      repo.findUnsettledByClub.mockResolvedValue([entry]);
      repo.recordPaymentTransaction.mockResolvedValue({
        payment,
        updatedEntries: [entry],
      });

      await service.recordPayment('club-1', toDecimal(999), 'admin-1');

      const [, updates] = repo.recordPaymentTransaction.mock.calls[0];
      expect(updates[0].newRemainingAfn.toString()).toBe('0');
      expect(updates[0].newPaidAfn.toString()).toBe('150');
    });
  });

  describe('getBalance', () => {
    it('should aggregate owed/paid/remaining across unsettled entries', async () => {
      repo.findUnsettledByClub.mockResolvedValue([
        makeEntry({
          totalOwedAfn: toDecimal(150),
          paidAfn: toDecimal(50),
          remainingAfn: toDecimal(100),
        }),
        makeEntry({
          id: 'entry-2',
          totalOwedAfn: toDecimal(200),
          paidAfn: toDecimal(0),
          remainingAfn: toDecimal(200),
        }),
      ]);

      const balance = await service.getBalance('club-1');

      expect(balance.totalOwedAfn.toString()).toBe('350');
      expect(balance.totalPaidAfn.toString()).toBe('50');
      expect(balance.remainingAfn.toString()).toBe('300');
      expect(balance.unsettledEntries).toHaveLength(2);
    });
  });

  describe('pass-through repo methods', () => {
    it('getEntries / getPayments / findByBookingId delegate to repo', async () => {
      repo.findAllByClub.mockResolvedValue([makeEntry()]);
      repo.findPaymentsByClub.mockResolvedValue([{ id: 'p1' } as ClubArPayment]);
      repo.findByBookingId.mockResolvedValue(makeEntry());

      await expect(service.getEntries('club-1')).resolves.toHaveLength(1);
      await expect(service.getPayments('club-1')).resolves.toHaveLength(1);
      await expect(service.findByBookingId('booking-1')).resolves.toBeTruthy();
    });
  });
});

// Made with Bob
