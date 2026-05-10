import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import {
  calculatePortfolioAccountTaxEstimate,
  calculatePortfolioTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimateSummary,
} from './portfolio-tax-estimates';

const estimateDate = new Date('2026-05-10T00:00:00.000Z');
const taxExplanationFixture = {
  description: 'Fiscalité de test.',
  title: 'Test',
};

describe('portfolio tax estimates', () => {
  it('estimates PEA tax with PFU before five years', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2022-05-10T00:00:00.000Z'),
        positions: [],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 113720,
      estimatedTaxCents: 6280,
      ruleId: 'PFU_2026_CAPITAL_INCOME',
      status: 'estimated',
      taxableGainCents: 20000,
    });
  });

  it('estimates PEA social contributions only after five years', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2021-05-10T00:00:00.000Z'),
        positions: [],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 116280,
      estimatedTaxCents: 3720,
      status: 'estimated',
      taxableGainCents: 20000,
    });
  });

  it('applies assurance-vie allowance after eight years', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      grossValue: '11000.00',
      openedAt: new Date('2018-05-10T00:00:00.000Z'),
      positions: [],
      transactions: [
        createTransaction({
          amount: '5000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 977900,
      estimatedTaxCents: 122100,
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
      status: 'estimated',
      taxableGainCents: 600000,
    });
    expect(estimate.taxExplanation.description).toMatch(
      /abattement annuel de 4.?600.?€/,
    );
    expect(estimate.taxExplanation.description).toMatch(
      /9.?200.?€ pour un couple/,
    );
    expect(estimate.taxExplanation.description).toMatch(
      /7,5.?% d’impôt sur le revenu/,
    );
    expect(estimate.taxExplanation.description).toMatch(
      /18,6.?% de prélèvements sociaux/,
    );
    expect(estimate.warnings.join(' ')).toContain(
      'Le foyer fiscal et les régimes historiques du contrat ne sont pas encore pris en compte',
    );
  });

  it('uses the pre-eight-year assurance-vie rule before maturity', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2020-05-11T00:00:00.000Z'),
        positions: [],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      estimatedTaxCents: 6280,
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_PRE_8_YEARS',
      status: 'estimated',
    });
  });

  it('estimates CTO tax when cost basis is measurable', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1600.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '10.00000000',
          }),
        ],
        valuationSnapshots: [createSnapshot({ value: '1500.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: 144300,
      estimatedTaxCents: 15700,
      status: 'estimated',
      taxableGainCents: 50000,
    });
  });

  it('returns a partial CTO estimate when cost basis is not reliable', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1500.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: null,
          }),
        ],
        valuationSnapshots: [createSnapshot({ value: '1500.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: null,
      confidence: 'low',
      status: 'partial',
      taxableGainCents: null,
    });
  });

  it('returns a partial crypto estimate with a warning', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      estimatedAt: estimateDate,
      grossValue: '1500.00',
      openedAt: new Date('2022-01-01T00:00:00.000Z'),
      positions: [
        createPosition({ assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto }),
      ],
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
          quantity: '0.10000000',
        }),
      ],
      valuationSnapshots: [createSnapshot({ value: '1500.00' })],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 134300,
      confidence: 'low',
      estimatedTaxCents: 15700,
      status: 'partial',
      taxableGainCents: 50000,
    });
    expect(estimate.warnings.join(' ')).toContain('fiscalité crypto réelle');
  });

  it('marks regulated savings as exempt', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
        estimatedAt: estimateDate,
        grossValue: '5000.00',
        openedAt: new Date('2015-01-01T00:00:00.000Z'),
        positions: [],
        transactions: [],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 500000,
      estimatedTaxCents: 0,
      status: 'exempt',
    });
  });

  it.each([
    PORTFOLIO_ACCOUNT_KINDS.pel,
    PORTFOLIO_ACCOUNT_KINDS.cel,
    PORTFOLIO_ACCOUNT_KINDS.per,
    PORTFOLIO_ACCOUNT_KINDS.pee,
    PORTFOLIO_ACCOUNT_KINDS.perco,
  ])('marks %s as not estimable', (accountKind) => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind,
        estimatedAt: estimateDate,
        grossValue: '5000.00',
        openedAt: new Date('2015-01-01T00:00:00.000Z'),
        positions: [],
        transactions: [],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: null,
      estimatedTaxCents: null,
      status: 'not_estimable',
    });
  });

  it('does not tax accounts without a positive gain', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        estimatedAt: estimateDate,
        grossValue: '900.00',
        openedAt: new Date('2021-05-10T00:00:00.000Z'),
        positions: [],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 90000,
      estimatedTaxCents: 0,
      taxableGainCents: 0,
    });
  });

  it('keeps non-estimable gross value separate in portfolio summaries', () => {
    expect(
      calculatePortfolioTaxEstimate([
        {
          afterTaxValueCents: 90000,
          confidence: 'medium',
          estimatedTaxCents: 10000,
          grossValueCents: 100000,
          notEstimableReason: null,
          ruleId: 'RULE',
          ruleLabel: 'Rule',
          scenario: 'FULL_LIQUIDATION_TODAY',
          status: 'estimated',
          taxExplanation: taxExplanationFixture,
          taxableGainCents: 10000,
          warnings: [],
        },
        {
          afterTaxValueCents: null,
          confidence: 'low',
          estimatedTaxCents: null,
          grossValueCents: 50000,
          notEstimableReason: 'insufficient_history',
          ruleId: null,
          ruleLabel: 'Not estimable',
          scenario: 'FULL_LIQUIDATION_TODAY',
          status: 'not_estimable',
          taxExplanation: taxExplanationFixture,
          taxableGainCents: null,
          warnings: [],
        },
      ]),
    ).toEqual({
      accountEstimates: expect.any(Array),
      estimatedAfterTaxValueForEstimableAccountsCents: 90000,
      grossTotalValueCents: 150000,
      grossValueForNotEstimableAccountsCents: 50000,
      hasPartialOrNonEstimableAccounts: true,
    });
  });

  it('estimates PEA unrealized gain tax from the displayed latent gain', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-05-10T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 40700,
      estimatedTaxCents: 9300,
      grossGainCents: 50000,
      ruleId: 'PFU_2026_CAPITAL_INCOME',
      status: 'estimated',
    });
  });

  it('estimates PEA unrealized gain with PFU before five years', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-05-11T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 34300,
      estimatedTaxCents: 15700,
      grossGainCents: 50000,
      ruleId: 'PFU_2026_CAPITAL_INCOME',
      status: 'estimated',
    });
  });

  it('applies assurance-vie allowance to displayed unrealized gain after eight years', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        estimatedAt: estimateDate,
        openedAt: new Date('2018-05-10T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '6000.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 477900,
      estimatedTaxCents: 122100,
      grossGainCents: 600000,
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
      status: 'estimated',
    });
  });

  it('uses the pre-eight-year assurance-vie rule for displayed unrealized gain before maturity', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        estimatedAt: estimateDate,
        openedAt: new Date('2018-05-11T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 34300,
      estimatedTaxCents: 15700,
      grossGainCents: 50000,
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_PRE_8_YEARS',
      status: 'estimated',
    });
  });

  it('does not tax zero or negative displayed unrealized gains', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-01-01T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '0.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 0,
      estimatedTaxCents: 0,
      grossGainCents: 0,
      status: 'estimated',
    });

    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-01-01T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '-250.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: -25000,
      estimatedTaxCents: 0,
      grossGainCents: -25000,
      status: 'estimated',
    });
  });

  it('does not make after-tax unrealized gain exceed the displayed latent gain', () => {
    const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      estimatedAt: estimateDate,
      openedAt: new Date('2021-01-01T00:00:00.000Z'),
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '30412.00' }),
    });

    expect(estimate.afterTaxGainCents).toBeLessThanOrEqual(
      estimate.grossGainCents,
    );
    expect(estimate).toMatchObject({
      afterTaxGainCents: 2086263,
      estimatedTaxCents: 954937,
      grossGainCents: 3041200,
    });
  });

  it('marks unrealized gain tax estimate partial when the source gain is partial', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-01-01T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({
          amount: '500.00',
          excludedUnmeasurablePositionsCount: 1,
          excludedUnmeasurableValueTotal: '100.00',
        }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 34300,
      estimatedTaxCents: 15700,
      status: 'partial',
    });
  });

  it('marks crypto unrealized gain tax estimate partial with crypto warning', () => {
    const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      estimatedAt: estimateDate,
      openedAt: new Date('2021-01-01T00:00:00.000Z'),
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
    });

    expect(estimate).toMatchObject({
      afterTaxGainCents: 34300,
      confidence: 'low',
      estimatedTaxCents: 15700,
      grossGainCents: 50000,
      status: 'partial',
    });
    expect(estimate.warnings.join(' ')).toContain('fiscalité crypto réelle');
  });

  it.each([
    PORTFOLIO_ACCOUNT_KINDS.pel,
    PORTFOLIO_ACCOUNT_KINDS.cel,
    PORTFOLIO_ACCOUNT_KINDS.per,
    PORTFOLIO_ACCOUNT_KINDS.pee,
    PORTFOLIO_ACCOUNT_KINDS.perco,
  ])('marks %s unrealized gain tax as not estimable', (accountKind) => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-01-01T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: null,
      estimatedTaxCents: null,
      grossGainCents: 50000,
      status: 'not_estimable',
    });
  });

  it('keeps non-estimable unrealized gains separate in summaries', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimateSummary([
        {
          afterTaxGainCents: 90000,
          confidence: 'medium',
          estimatedTaxCents: 10000,
          grossGainCents: 100000,
          notEstimableReason: null,
          ruleId: 'RULE',
          ruleLabel: 'Rule',
          scenario: 'FULL_LIQUIDATION_TODAY',
          status: 'estimated',
          taxExplanation: taxExplanationFixture,
          warnings: [],
        },
        {
          afterTaxGainCents: null,
          confidence: 'low',
          estimatedTaxCents: null,
          grossGainCents: 50000,
          notEstimableReason: 'insufficient_history',
          ruleId: null,
          ruleLabel: 'Not estimable',
          scenario: 'FULL_LIQUIDATION_TODAY',
          status: 'not_estimable',
          taxExplanation: taxExplanationFixture,
          warnings: [],
        },
      ]),
    ).toEqual({
      accountEstimates: expect.any(Array),
      afterTaxGainForEstimableAccountsCents: 90000,
      grossGainForNotEstimableAccountsCents: 50000,
      grossGainTotalCents: 150000,
      hasPartialOrNonEstimableAccounts: true,
    });
  });
});

function createPosition(
  overrides: Partial<PortfolioPositionSummary> = {},
): PortfolioPositionSummary {
  return {
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    id: 'position-1',
    isin: null,
    label: 'Position',
    symbol: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createTransaction(
  overrides: Partial<PortfolioTransactionSummary>,
): PortfolioTransactionSummary {
  return {
    amount: '0.00',
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2026-01-01T00:00:00.000Z'),
    feeAmount: null,
    id: 'transaction-1',
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    portfolioPositionId: null,
    quantity: null,
    unitPrice: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createSnapshot(
  overrides: Partial<PortfolioValuationSnapshotSummary>,
): PortfolioValuationSnapshotSummary {
  return {
    createdAt: new Date('2026-05-10T00:00:00.000Z'),
    id: 'snapshot-1',
    portfolioPositionId: 'position-1',
    positionAssetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    positionLabel: 'Position',
    positionSymbol: null,
    source: PORTFOLIO_VALUATION_SOURCES.manual,
    updatedAt: new Date('2026-05-10T00:00:00.000Z'),
    valuedAt: new Date('2026-05-10T00:00:00.000Z'),
    value: '0.00',
    ...overrides,
  };
}

function createUnrealizedGainLoss(
  overrides: Partial<{
    amount: string | null;
    costBasisTotal: string;
    currentValueTotal: string;
    excludedCashAccountNames: string[];
    excludedCashValueTotal: string;
    excludedUnmeasurablePositions: [];
    excludedUnmeasurablePositionsCount: number;
    excludedUnmeasurableValueTotal: string;
    rate: number | null;
  }> = {},
) {
  return {
    amount: '500.00',
    costBasisTotal: '1000.00',
    currentValueTotal: '1500.00',
    excludedCashAccountNames: [],
    excludedCashValueTotal: '0.00',
    excludedUnmeasurablePositions: [],
    excludedUnmeasurablePositionsCount: 0,
    excludedUnmeasurableValueTotal: '0.00',
    rate: 0.5,
    ...overrides,
  };
}
