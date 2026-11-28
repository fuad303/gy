import { ForbiddenException } from '@nestjs/common';
import { assertOwnership, assertOneOf } from '../ownership.helper.js';

describe('assertOwnership', () => {
  it('does not throw when ownerId matches requestingUserId', () => {
    expect(() => assertOwnership('user-1', 'user-1', 'Club')).not.toThrow();
  });

  it('throws ForbiddenException when ownerId does not match', () => {
    expect(() => assertOwnership('user-1', 'user-2', 'Club')).toThrow(ForbiddenException);
  });

  it('includes entity name in error message', () => {
    try {
      assertOwnership('user-1', 'user-2', 'Slot');
    } catch (e) {
      expect((e as ForbiddenException).message).toContain('Slot');
    }
  });
});

describe('assertOneOf', () => {
  it('does not throw when requestingUserId is in allowedIds', () => {
    expect(() => assertOneOf(['user-1', 'user-2'], 'user-1', 'cancellation')).not.toThrow();
    expect(() => assertOneOf(['user-1', 'user-2'], 'user-2', 'cancellation')).not.toThrow();
  });

  it('throws ForbiddenException when requestingUserId is not in allowedIds', () => {
    expect(() => assertOneOf(['user-1', 'user-2'], 'user-3', 'cancellation')).toThrow(ForbiddenException);
  });

  it('throws ForbiddenException when allowedIds is empty', () => {
    expect(() => assertOneOf([], 'user-1', 'action')).toThrow(ForbiddenException);
  });

  it('includes action name in error message', () => {
    try {
      assertOneOf(['user-1'], 'user-2', 'booking cancellation');
    } catch (e) {
      expect((e as ForbiddenException).message).toContain('booking cancellation');
    }
  });
});
