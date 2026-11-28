import { BadRequestException } from '@nestjs/common';
import { assertImageLimit, removeImage, assertValidImageFile } from '../image.helper.js';

describe('assertImageLimit', () => {
  it('does not throw when under the limit', () => {
    expect(() => assertImageLimit(['a.jpg', 'b.jpg'], 2, 5, 'Club')).not.toThrow();
  });

  it('does not throw when exactly at the limit', () => {
    expect(() => assertImageLimit(['a.jpg', 'b.jpg', 'c.jpg'], 2, 5, 'Club')).not.toThrow();
  });

  it('throws BadRequestException when would exceed limit', () => {
    expect(() => assertImageLimit(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg'], 1, 5, 'Club')).toThrow(BadRequestException);
  });

  it('throws BadRequestException for team limit of 3', () => {
    expect(() => assertImageLimit(['a.jpg', 'b.jpg', 'c.jpg'], 1, 3, 'Team')).toThrow(BadRequestException);
  });

  it('includes entity name and limit in error message', () => {
    try {
      assertImageLimit(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg'], 1, 5, 'Club');
    } catch (e) {
      expect((e as BadRequestException).message).toContain('Club');
      expect((e as BadRequestException).message).toContain('5');
    }
  });
});

describe('removeImage', () => {
  it('removes the URL from the array', () => {
    const result = removeImage(['a.jpg', 'b.jpg', 'c.jpg'], 'b.jpg', 'Club');
    expect(result).toEqual(['a.jpg', 'c.jpg']);
  });

  it('throws BadRequestException when URL is not in array', () => {
    expect(() => removeImage(['a.jpg', 'b.jpg'], 'z.jpg', 'Club')).toThrow(BadRequestException);
  });

  it('returns empty array when removing the only image', () => {
    const result = removeImage(['a.jpg'], 'a.jpg', 'Team');
    expect(result).toEqual([]);
  });
});

describe('assertValidImageFile', () => {
  const makeFile = (mimetype: string, size: number): Express.Multer.File =>
    ({ mimetype, size, originalname: 'test.jpg' } as Express.Multer.File);

  it('does not throw for valid jpeg under limit', () => {
    expect(() => assertValidImageFile(makeFile('image/jpeg', 1024), 5 * 1024 * 1024)).not.toThrow();
  });

  it('does not throw for valid png under limit', () => {
    expect(() => assertValidImageFile(makeFile('image/png', 1024), 5 * 1024 * 1024)).not.toThrow();
  });

  it('does not throw for valid webp under limit', () => {
    expect(() => assertValidImageFile(makeFile('image/webp', 1024), 5 * 1024 * 1024)).not.toThrow();
  });

  it('throws BadRequestException for invalid mime type', () => {
    expect(() => assertValidImageFile(makeFile('image/gif', 1024), 5 * 1024 * 1024)).toThrow(BadRequestException);
  });

  it('throws BadRequestException for pdf', () => {
    expect(() => assertValidImageFile(makeFile('application/pdf', 1024), 5 * 1024 * 1024)).toThrow(BadRequestException);
  });

  it('throws BadRequestException when file exceeds size limit', () => {
    const sixMb = 6 * 1024 * 1024;
    expect(() => assertValidImageFile(makeFile('image/jpeg', sixMb), 5 * 1024 * 1024)).toThrow(BadRequestException);
  });

  it('does not throw when file is exactly at size limit', () => {
    const fiveMb = 5 * 1024 * 1024;
    expect(() => assertValidImageFile(makeFile('image/jpeg', fiveMb), 5 * 1024 * 1024)).not.toThrow();
  });
});
