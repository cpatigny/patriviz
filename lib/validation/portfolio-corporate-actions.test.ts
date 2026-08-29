import { parsePortfolioCorporateActionFormData } from './portfolio-corporate-actions';

function createFormData(overrides: Record<string, string> = {}) {
  const values = {
    accountId: 'account-1',
    effectiveAt: '2026-08-28',
    intradayOrder: '1',
    kind: 'REVERSE_SPLIT',
    positionId: 'position-1',
    ratioDenominator: '10',
    ratioNumerator: '1',
    resultingQuantity: '3',
    ...overrides,
  };
  const formData = new FormData();
  for (const [key, value] of Object.entries(values)) formData.set(key, value);
  return formData;
}

describe('portfolio corporate action validation', () => {
  it('accepts a positive cash-in-lieu amount on a reported reverse split', () => {
    const result = parsePortfolioCorporateActionFormData(
      createFormData({ cashInLieuAmount: '42,17' }),
    );
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.cashInLieuAmount).toBe('42.17');
  });

  it('rejects cash in lieu without a broker-reported final quantity', () => {
    const result = parsePortfolioCorporateActionFormData(
      createFormData({ cashInLieuAmount: '42.17', resultingQuantity: '' }),
    );
    expect(result.success).toBe(false);
  });

  it('rejects cash in lieu on a split and non-positive amounts', () => {
    expect(
      parsePortfolioCorporateActionFormData(
        createFormData({
          cashInLieuAmount: '42.17',
          kind: 'SPLIT',
          ratioDenominator: '1',
          ratioNumerator: '2',
        }),
      ).success,
    ).toBe(false);
    expect(
      parsePortfolioCorporateActionFormData(
        createFormData({ cashInLieuAmount: '0' }),
      ).success,
    ).toBe(false);
  });
});
