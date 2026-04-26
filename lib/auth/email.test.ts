import { describe, expect, it } from '@jest/globals';

import { normalizeEmail } from './email';

describe('normalizeEmail', () => {
  it('trims and lowercases e-mail addresses', () => {
    expect(normalizeEmail(' Owner@Example.com ')).toBe('owner@example.com');
  });

  it('returns null for missing values', () => {
    expect(normalizeEmail()).toBeNull();
    expect(normalizeEmail(null)).toBeNull();
  });
});
