import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';

import {
  CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS,
  parseCreatePortfolioTransactionFormData,
} from './portfolio-transactions';

describe('portfolio transaction form validation', () => {
  it('parses and normalizes a valid transaction payload', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-12-06');
    formData.set('amount', '500,5');
    formData.set('description', '  Virement entrant  ');

    expect(parseCreatePortfolioTransactionFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        executedAt: '2025-12-06',
        amount: '500.5',
        description: 'Virement entrant',
      },
    });
  });

  it('returns an invalid amount error when the amount is malformed', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-12-06');
    formData.set('amount', '500.999');

    expect(parseCreatePortfolioTransactionFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAmount,
    });
  });

  it('returns an invalid date error when the movement date is missing', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('amount', '500');

    expect(parseCreatePortfolioTransactionFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidExecutedAt,
    });
  });
});
