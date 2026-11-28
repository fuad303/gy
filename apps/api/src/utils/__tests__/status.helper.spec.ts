import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertFound,
  assertClubApproved,
  assertClubNotBlocked,
  assertUserActive,
  assertTeamActive,
} from '../status.helper.js';

describe('assertFound', () => {
  it('does not throw when value is present', () => {
    expect(() => assertFound({ id: '1' }, 'Club')).not.toThrow();
  });

  it('throws NotFoundException when value is null', () => {
    expect(() => assertFound(null, 'Club', 'abc')).toThrow(NotFoundException);
  });

  it('throws NotFoundException when value is undefined', () => {
    expect(() => assertFound(undefined, 'Slot')).toThrow(NotFoundException);
  });

  it('includes entity name in message', () => {
    try {
      assertFound(null, 'Booking', 'xyz');
    } catch (e) {
      expect((e as NotFoundException).message).toContain('Booking');
      expect((e as NotFoundException).message).toContain('xyz');
    }
  });
});

describe('assertClubApproved', () => {
  it('does not throw when status is APPROVED', () => {
    expect(() => assertClubApproved({ status: 'APPROVED', name: 'Test Club' })).not.toThrow();
  });

  it('throws ForbiddenException when status is PENDING', () => {
    expect(() => assertClubApproved({ status: 'PENDING', name: 'Test Club' })).toThrow(ForbiddenException);
  });

  it('throws ForbiddenException when status is BLOCKED', () => {
    expect(() => assertClubApproved({ status: 'BLOCKED', name: 'Test Club' })).toThrow(ForbiddenException);
  });

  it('throws ForbiddenException when status is REJECTED', () => {
    expect(() => assertClubApproved({ status: 'REJECTED', name: 'Test Club' })).toThrow(ForbiddenException);
  });
});

describe('assertClubNotBlocked', () => {
  it('does not throw when status is APPROVED', () => {
    expect(() => assertClubNotBlocked({ status: 'APPROVED', name: 'Club' })).not.toThrow();
  });

  it('does not throw when status is PENDING', () => {
    expect(() => assertClubNotBlocked({ status: 'PENDING', name: 'Club' })).not.toThrow();
  });

  it('throws ForbiddenException when status is BLOCKED', () => {
    expect(() => assertClubNotBlocked({ status: 'BLOCKED', name: 'Club' })).toThrow(ForbiddenException);
  });
});

describe('assertUserActive', () => {
  it('does not throw when status is ACTIVE', () => {
    expect(() => assertUserActive({ status: 'ACTIVE', name: 'Ahmed' })).not.toThrow();
  });

  it('throws ForbiddenException when status is BLOCKED', () => {
    expect(() => assertUserActive({ status: 'BLOCKED', name: 'Ahmed' })).toThrow(ForbiddenException);
  });
});

describe('assertTeamActive', () => {
  it('does not throw when status is ACTIVE', () => {
    expect(() => assertTeamActive({ status: 'ACTIVE', name: 'Team A' })).not.toThrow();
  });

  it('throws ForbiddenException when status is BLOCKED', () => {
    expect(() => assertTeamActive({ status: 'BLOCKED', name: 'Team A' })).toThrow(ForbiddenException);
  });
});
