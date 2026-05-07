import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';

import {
  CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS,
  parseCreatePortfolioTransactionFormData,
} from './portfolio-transactions';

describe('portfolio transaction form validation', () => {
  it('parses and normalizes a valid account-level payload', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-12-06');
    formData.set('amount', '500,5');
    formData.set('description', '  Virement entrant  ');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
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

  it('parses and normalizes a valid dividend payload linked to a position', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.dividend);
    formData.set('executedAt', '2025-12-15');
    formData.set('positionId', 'position-1');
    formData.set('amount', '18,4');
    formData.set('description', '  Dividende trimestriel  ');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
        executedAt: '2025-12-15',
        positionId: 'position-1',
        amount: '18.4',
        description: 'Dividende trimestriel',
      },
    });
  });

  it('parses a bond coupon as the existing position income kind', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.dividend);
    formData.set('executedAt', '2025-12-15');
    formData.set('positionId', 'position-1');
    formData.set('amount', '18,4');

    expect(
      parseCreatePortfolioTransactionFormData(formData, 'PEA', 'BOND'),
    ).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
        executedAt: '2025-12-15',
        positionId: 'position-1',
        amount: '18.4',
        description: undefined,
      },
    });
  });

  it('rejects position income for a crypto position even outside a crypto account', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.dividend);
    formData.set('executedAt', '2025-12-15');
    formData.set('positionId', 'position-1');
    formData.set('amount', '18');

    expect(
      parseCreatePortfolioTransactionFormData(formData, 'PEA', 'CRYPTO'),
    ).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidKind,
    });
  });

  it('parses and normalizes a valid buy payload linked to a position', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '2');
    formData.set('unitPrice', '512,3');
    formData.set('feeAmount', '1,99');
    formData.set('description', '  Ordre PEA  ');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        executedAt: '2025-12-08',
        positionId: 'position-1',
        quantity: '2',
        unitPrice: '512.3',
        feeAmount: '1.99',
        description: 'Ordre PEA',
      },
    });
  });

  it('returns an invalid amount error when the amount is malformed', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2025-12-06');
    formData.set('amount', '500.999');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAmount,
    });
  });

  it('returns an invalid date error when the operation date is missing', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('amount', '500');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidExecutedAt,
    });
  });

  it('returns an invalid position error when a linked operation omits it', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('quantity', '2');
    formData.set('unitPrice', '512.3');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidPositionId,
    });
  });

  it('rejects a fractional quantity for a PEA buy', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '0.1');
    formData.set('unitPrice', '512.3');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidQuantity,
    });
  });

  it('parses a PEA fund buy as an amount-based trade when the position type is known', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('amount', '250');
    formData.set('feeAmount', '1,50');

    expect(
      parseCreatePortfolioTransactionFormData(formData, 'PEA', 'FUND'),
    ).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        executedAt: '2025-12-08',
        positionId: 'position-1',
        amount: '250',
        feeAmount: '1.50',
        description: undefined,
      },
    });
  });

  it('parses a PEA SCPI buy as a part-based trade when the position type is known', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '4');
    formData.set('unitPrice', '1135');
    formData.set('feeAmount', '12,50');

    expect(
      parseCreatePortfolioTransactionFormData(formData, 'PEA', 'SCPI'),
    ).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        executedAt: '2025-12-08',
        positionId: 'position-1',
        quantity: '4',
        unitPrice: '1135',
        feeAmount: '12.50',
        description: undefined,
      },
    });
  });

  it('rejects an amount-only PEA SCPI buy because SCPI are tracked in parts', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('amount', '4500');

    expect(
      parseCreatePortfolioTransactionFormData(formData, 'PEA', 'SCPI'),
    ).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidQuantity,
    });
  });

  it('parses an assurance-vie buy as an amount-based trade', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('amount', '250');
    formData.set('feeAmount', '1,50');

    expect(
      parseCreatePortfolioTransactionFormData(formData, 'LIFE_INSURANCE'),
    ).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        executedAt: '2025-12-08',
        positionId: 'position-1',
        amount: '250',
        feeAmount: '1.50',
        description: undefined,
      },
    });
  });

  it('rejects a dividend payload for a crypto account', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.dividend);
    formData.set('executedAt', '2025-12-15');
    formData.set('positionId', 'position-1');
    formData.set('amount', '18');

    expect(parseCreatePortfolioTransactionFormData(formData, 'CRYPTO')).toEqual(
      {
        ok: false,
        code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidKind,
      },
    );
  });
});
