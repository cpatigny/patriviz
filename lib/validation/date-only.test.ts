import { describe, expect, it } from '@jest/globals';

import {
  getTodayDateOnlyString,
  isDateOnlyOnOrAfterDate,
  isDateOnlyOnOrBeforeToday,
  isValidDateOnlyString,
  parseDateOnlyToUtcDate,
} from './date-only';

describe('date-only validation', () => {
  it('accepts real date-only values and parses them at UTC midnight', () => {
    expect(isValidDateOnlyString('2026-02-28')).toBe(true);
    expect(isValidDateOnlyString('2024-02-29')).toBe(true);
    expect(parseDateOnlyToUtcDate('2026-02-28')?.toISOString()).toBe(
      '2026-02-28T00:00:00.000Z',
    );
  });

  it('rejects impossible calendar dates without JavaScript rollover', () => {
    expect(isValidDateOnlyString('2026-02-31')).toBe(false);
    expect(isValidDateOnlyString('2025-02-29')).toBe(false);
    expect(isValidDateOnlyString('2026-13-01')).toBe(false);
    expect(parseDateOnlyToUtcDate('2026-02-31')).toBeNull();
  });

  it('compares date-only values against persisted calendar days', () => {
    const minimumDate = new Date('2025-12-06T15:30:00.000Z');

    expect(isDateOnlyOnOrAfterDate('2025-12-06', minimumDate)).toBe(true);
    expect(isDateOnlyOnOrAfterDate('2025-12-07', minimumDate)).toBe(true);
    expect(isDateOnlyOnOrAfterDate('2025-12-05', minimumDate)).toBe(false);
    expect(isDateOnlyOnOrAfterDate('invalid-date', minimumDate)).toBe(false);
  });

  it('compares date-only values against today in the product timezone', () => {
    const now = new Date('2026-05-30T22:30:00.000Z');

    expect(getTodayDateOnlyString({ now })).toBe('2026-05-31');
    expect(isDateOnlyOnOrBeforeToday('2026-05-31', { now })).toBe(true);
    expect(isDateOnlyOnOrBeforeToday('2026-06-01', { now })).toBe(false);
    expect(isDateOnlyOnOrBeforeToday('invalid-date', { now })).toBe(false);
  });
});
