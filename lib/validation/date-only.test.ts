import { describe, expect, it } from '@jest/globals';

import { isValidDateOnlyString, parseDateOnlyToUtcDate } from './date-only';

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
});
