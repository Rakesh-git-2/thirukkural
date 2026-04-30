import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getDailyKuralId, formatKuralId, chapterIllustrationUrl } from './utils.ts';

describe('getDailyKuralId()', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns a number between 1 and 1330 inclusive', () => {
    const id = getDailyKuralId();
    expect(id).toBeGreaterThanOrEqual(1);
    expect(id).toBeLessThanOrEqual(1330);
  });

  it('is deterministic for the same date', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-06-15'));
    const id1 = getDailyKuralId();
    const id2 = getDailyKuralId();
    expect(id1).toBe(id2);
  });

  it('returns different values for different dates', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-01'));
    const id1 = getDailyKuralId();
    vi.setSystemTime(new Date('2024-06-15'));
    const id2 = getDailyKuralId();
    // Different days should almost certainly produce different IDs
    expect(id1).not.toBe(id2);
  });

  it('never returns 0', () => {
    // Check a full year cycle
    const start = new Date('2024-01-01').getTime();
    const ids = Array.from({ length: 365 }, (_, i) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(start + i * 86400000));
      return getDailyKuralId();
    });
    vi.useRealTimers();
    expect(ids.every(id => id >= 1)).toBe(true);
  });
});

describe('formatKuralId()', () => {
  it('pads 1 to "0001"', () => expect(formatKuralId(1)).toBe('0001'));
  it('pads 10 to "0010"', () => expect(formatKuralId(10)).toBe('0010'));
  it('pads 100 to "0100"', () => expect(formatKuralId(100)).toBe('0100'));
  it('does not pad 1330', () => expect(formatKuralId(1330)).toBe('1330'));
  it('pads 999 to "0999"', () => expect(formatKuralId(999)).toBe('0999'));
});

describe('chapterIllustrationUrl()', () => {
  it('formats chapter 1 as /images/chapters/001.webp', () => {
    expect(chapterIllustrationUrl(1)).toBe('/images/chapters/001.webp');
  });

  it('formats chapter 10 as /images/chapters/010.webp', () => {
    expect(chapterIllustrationUrl(10)).toBe('/images/chapters/010.webp');
  });

  it('formats chapter 100 as /images/chapters/100.webp', () => {
    expect(chapterIllustrationUrl(100)).toBe('/images/chapters/100.webp');
  });

  it('formats chapter 133 as /images/chapters/133.webp', () => {
    expect(chapterIllustrationUrl(133)).toBe('/images/chapters/133.webp');
  });
});
