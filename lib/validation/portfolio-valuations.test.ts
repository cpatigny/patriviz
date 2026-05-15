import { describe, expect, it } from '@jest/globals';

import {
  CREATE_PORTFOLIO_VALUATION_FORM_ERRORS,
  parseCreatePortfolioValuationFormData,
} from './portfolio-valuations';

describe('portfolio valuation validation', () => {
  it('parses several valid valuation entries from one form payload', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('valuedAt', '2025-12-31');
    formData.append('positionIds', 'position-1');
    formData.append('positionValues', '500,25');
    formData.append('positionIds', 'position-2');
    formData.append('positionValues', '');
    formData.append('positionIds', 'position-3');
    formData.append('positionValues', '1250');

    expect(parseCreatePortfolioValuationFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        entries: [
          {
            positionId: 'position-1',
            value: '500.25',
          },
          {
            positionId: 'position-3',
            value: '1250',
          },
        ],
        valuedAt: '2025-12-31',
      },
    });
  });

  it('rejects a form when no valuation value is filled', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('valuedAt', '2025-12-31');
    formData.append('positionIds', 'position-1');
    formData.append('positionValues', '');

    expect(parseCreatePortfolioValuationFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidEntries,
    });
  });

  it('rejects an invalid filled valuation amount', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('valuedAt', '2025-12-31');
    formData.append('positionIds', 'position-1');
    formData.append('positionValues', '0');

    expect(parseCreatePortfolioValuationFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidEntries,
    });
  });

  it('rejects an impossible valuation date', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('valuedAt', '2026-02-31');
    formData.append('positionIds', 'position-1');
    formData.append('positionValues', '500');

    expect(parseCreatePortfolioValuationFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidValuedAt,
    });
  });
});
