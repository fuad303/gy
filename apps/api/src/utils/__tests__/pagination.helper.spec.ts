import { parsePagination } from '../pagination.helper.js';

describe('parsePagination', () => {
  it('returns defaults when nothing is provided', () => {
    const result = parsePagination({});
    expect(result.limit).toBe(20);
    expect(result.offset).toBe(0);
  });

  it('returns defaults for undefined values', () => {
    const result = parsePagination({ limit: undefined, offset: undefined });
    expect(result.limit).toBe(20);
    expect(result.offset).toBe(0);
  });

  it('returns defaults for null values', () => {
    const result = parsePagination({ limit: null, offset: null });
    expect(result.limit).toBe(20);
    expect(result.offset).toBe(0);
  });

  it('clamps limit of 0 to default (20)', () => {
    expect(parsePagination({ limit: 0 }).limit).toBe(20);
  });

  it('clamps negative limit to default (20)', () => {
    expect(parsePagination({ limit: -5 }).limit).toBe(20);
  });

  it('clamps limit above 100 to 100', () => {
    expect(parsePagination({ limit: 500 }).limit).toBe(100);
    expect(parsePagination({ limit: 101 }).limit).toBe(100);
  });

  it('accepts limit exactly at 100', () => {
    expect(parsePagination({ limit: 100 }).limit).toBe(100);
  });

  it('accepts limit exactly at 1', () => {
    expect(parsePagination({ limit: 1 }).limit).toBe(1);
  });

  it('clamps negative offset to 0', () => {
    expect(parsePagination({ offset: -1 }).offset).toBe(0);
  });

  it('accepts valid offset', () => {
    expect(parsePagination({ offset: 40 }).offset).toBe(40);
  });

  it('floors decimal offset', () => {
    expect(parsePagination({ offset: 10.7 }).offset).toBe(10);
  });

  it('parses string values correctly', () => {
    const result = parsePagination({ limit: '50', offset: '20' });
    expect(result.limit).toBe(50);
    expect(result.offset).toBe(20);
  });

  it('returns defaults for non-numeric string', () => {
    const result = parsePagination({ limit: 'abc', offset: 'xyz' });
    expect(result.limit).toBe(20);
    expect(result.offset).toBe(0);
  });
});
