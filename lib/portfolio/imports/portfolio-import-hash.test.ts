import { describe, expect, it } from '@jest/globals';

import { hashPortfolioImportRow } from './portfolio-import-hash';

describe('hashPortfolioImportRow', () => {
  it('returns a stable hash independent from object key order', () => {
    expect(
      hashPortfolioImportRow({
        value: '100.00',
        position: { label: 'ETF World', id: 'position-1' },
        date: '2026-05-12',
      }),
    ).toBe(
      hashPortfolioImportRow({
        date: '2026-05-12',
        position: { id: 'position-1', label: 'ETF World' },
        value: '100.00',
      }),
    );
  });
});
