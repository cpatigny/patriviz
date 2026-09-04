import { describe, expect, it } from '@jest/globals';

import { APP_ROUTES } from '@/lib/constants/routes';

import {
  EDITORIAL_AUTHOR,
  parseEditorialReviewDate,
} from './editorial-content';

describe('editorial content metadata', () => {
  it('returns a valid ISO review date unchanged', () => {
    expect(parseEditorialReviewDate('2026-09-02')).toBe('2026-09-02');
  });

  it.each(['02/09/2026', '2026-02-30', '2025-02-29'])(
    'rejects invalid review date %s with an explicit error',
    (value) => {
      expect(() => parseEditorialReviewDate(value)).toThrow(
        new Error(`Invalid editorial review date: ${value}`),
      );
    },
  );

  it('identifies the Patriviz creator as the editorial author', () => {
    expect(EDITORIAL_AUTHOR).toEqual({
      name: 'Clément Patigny',
      href: APP_ROUTES.about,
      role: 'créateur de Patriviz',
    });
  });
});
