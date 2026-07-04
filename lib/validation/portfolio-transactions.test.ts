import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';

import {
  CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS,
  parseCreatePortfolioArbitrageFormData,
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
    formData.set('amount', '1024,6');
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
        amount: '1024.6',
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

  it('returns an invalid date error when the operation date cannot exist', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '2026-02-31');
    formData.set('amount', '500');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidExecutedAt,
    });
  });

  it('returns a future date error when the operation date is after today', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    formData.set('executedAt', '9999-12-31');
    formData.set('amount', '500');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.futureExecutedAt,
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

  it('parses a PEA opening position from quantity and current value', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.positionOpening);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '2');
    formData.set('amount', '1024,60');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        executedAt: '2025-12-08',
        positionId: 'position-1',
        quantity: '2',
        amount: '1024.60',
        description: undefined,
      },
    });
  });

  it('requires a current value for a PEA opening position', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.positionOpening);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '2');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAmount,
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

  it('parses a crypto buy from quantity and order amount', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '0,00469344');
    formData.set('amount', '375');
    formData.set('feeAmount', '0,94');

    expect(parseCreatePortfolioTransactionFormData(formData, 'CRYPTO')).toEqual(
      {
        ok: true,
        data: {
          accountId: 'account-1',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          executedAt: '2025-12-08',
          positionId: 'position-1',
          quantity: '0.00469344',
          amount: '375',
          feeAmount: '0.94',
          description: undefined,
        },
      },
    );
  });

  it('parses a PEA SCPI buy as a part-based trade when the position type is known', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('quantity', '4');
    formData.set('amount', '4540');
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
        amount: '4540',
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

  it('rejects raw arbitrage rows from the generic transaction form', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.arbitrageOut);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('amount', '1000');
    formData.set('feeAmount', '5,00');
    formData.set('description', '  Arbitrage vers UC  ');

    expect(
      parseCreatePortfolioTransactionFormData(formData, 'LIFE_INSURANCE'),
    ).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidKind,
    });
  });

  it('rejects arbitrage movements for accounts that do not support them', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('kind', PORTFOLIO_TRANSACTION_KINDS.arbitrageIn);
    formData.set('executedAt', '2025-12-08');
    formData.set('positionId', 'position-1');
    formData.set('amount', '1000');

    expect(parseCreatePortfolioTransactionFormData(formData, 'PEA')).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidKind,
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

describe('portfolio arbitrage form validation', () => {
  it('parses and normalizes a valid support-to-support arbitrage payload', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('sourcePositionId', 'source-position');
    formData.set('targetPositionId', 'target-position');
    formData.set('executedAt', '2025-12-08');
    formData.set('amount', '1000');
    formData.set('feeAmount', '5,00');
    formData.set('description', '  Arbitrage vers UC  ');

    expect(parseCreatePortfolioArbitrageFormData(formData)).toEqual({
      ok: true,
      data: {
        accountId: 'account-1',
        sourcePositionId: 'source-position',
        targetPositionId: 'target-position',
        executedAt: '2025-12-08',
        amount: '1000',
        feeAmount: '5.00',
        description: 'Arbitrage vers UC',
      },
    });
  });

  it('rejects an arbitrage using the same source and target support', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('sourcePositionId', 'source-position');
    formData.set('targetPositionId', 'source-position');
    formData.set('executedAt', '2025-12-08');
    formData.set('amount', '1000');

    expect(parseCreatePortfolioArbitrageFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidPositionId,
    });
  });

  it('rejects a future arbitrage date', () => {
    const formData = new FormData();
    formData.set('accountId', 'account-1');
    formData.set('sourcePositionId', 'source-position');
    formData.set('targetPositionId', 'target-position');
    formData.set('executedAt', '9999-12-31');
    formData.set('amount', '1000');

    expect(parseCreatePortfolioArbitrageFormData(formData)).toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.futureExecutedAt,
    });
  });
});
