import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_ANNUITY_TYPES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TAX_EXIT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import {
  calculatePortfolioAccountTaxEstimate,
  calculateFrenchCryptoDisposalTaxableGain,
  calculatePortfolioTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimateSummary,
  createPortfolioAccountTaxCalculationMethod,
  createPortfolioTaxProfile,
  createPortfolioUnrealizedGainTaxCalculationMethod,
  summarizeEmployeeSavingsFiscalHistory,
  summarizeCryptoFiscalHistory,
  summarizeLifeInsuranceFiscalHistory,
  summarizePerFiscalHistory,
  type PortfolioTaxProfile,
} from './portfolio-tax-estimates';

const estimateDate = new Date('2026-05-10T00:00:00.000Z');
const singleTaxProfile = {
  capitalIncomeTaxRegime: 'flat_tax',
  capitalLossCarryforwardBuckets: [],
  capitalLossCarryforwardCents: 0,
  capitalLossCarryforwardTaxYear: null,
  frenchTaxResident: true,
  householdStatus: 'single',
  marginalIncomeTaxRate: null,
} as const satisfies PortfolioTaxProfile;
const coupleTaxProfile = {
  capitalIncomeTaxRegime: 'flat_tax',
  capitalLossCarryforwardBuckets: [],
  capitalLossCarryforwardCents: 0,
  capitalLossCarryforwardTaxYear: null,
  frenchTaxResident: true,
  householdStatus: 'couple',
  marginalIncomeTaxRate: null,
} as const satisfies PortfolioTaxProfile;
const tmi30TaxProfile = {
  capitalIncomeTaxRegime: 'flat_tax',
  capitalLossCarryforwardBuckets: [],
  capitalLossCarryforwardCents: 0,
  capitalLossCarryforwardTaxYear: null,
  frenchTaxResident: true,
  householdStatus: 'single',
  marginalIncomeTaxRate: 0.3,
} as const satisfies PortfolioTaxProfile;
const taxExplanationFixture = {
  description: 'Fiscalité de test.',
  title: 'Test',
};

describe('portfolio tax estimates', () => {
  it('builds the tax profile with normalized capital loss carryforwards', () => {
    expect(
      createPortfolioTaxProfile({
        taxCapitalLossCarryforwardAmount: '1234.56',
        taxCapitalLossCarryforwardTaxYear: 2025,
        taxHouseholdStatus: 'SINGLE',
        taxMarginalIncomeRate: 'RATE_30',
      }),
    ).toMatchObject({
      capitalLossCarryforwardBuckets: [
        {
          amountCents: 123456,
          taxYear: 2025,
        },
      ],
      capitalLossCarryforwardCents: 123456,
      capitalLossCarryforwardTaxYear: 2025,
      householdStatus: 'single',
      marginalIncomeTaxRate: 0.3,
    });
  });

  it('builds the tax profile from yearly capital loss carryforward buckets', () => {
    expect(
      createPortfolioTaxProfile({
        taxCapitalLossCarryforwardAmount: '999.99',
        taxCapitalLossCarryforwards: [
          { amount: '300.00', taxYear: 2024 },
          { amount: '-100.00', taxYear: 2025 },
          { amount: '150.25', taxYear: 2025 },
        ],
        taxCapitalLossCarryforwardTaxYear: 2023,
      }),
    ).toMatchObject({
      capitalLossCarryforwardBuckets: [
        {
          amountCents: 30000,
          taxYear: 2024,
        },
        {
          amountCents: 0,
          taxYear: 2025,
        },
        {
          amountCents: 15025,
          taxYear: 2025,
        },
      ],
      capitalLossCarryforwardCents: 99999,
      capitalLossCarryforwardTaxYear: 2023,
    });
  });

  it.each([
    ['PEA', PORTFOLIO_ACCOUNT_KINDS.pea],
    ['PEA-PME', PORTFOLIO_ACCOUNT_KINDS.peaPme],
  ])('estimates %s tax with PFU before five years', (_label, accountKind) => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind,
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

  it.each([
    ['PEA', PORTFOLIO_ACCOUNT_KINDS.pea],
    ['PEA-PME', PORTFOLIO_ACCOUNT_KINDS.peaPme],
  ])(
    'estimates %s social contributions only after five years',
    (_label, accountKind) => {
      expect(
        calculatePortfolioAccountTaxEstimate({
          accountKind,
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
    },
  );

  it('applies assurance-vie allowance after eight years', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      grossValue: '11000.00',
      openedAt: new Date('2018-05-10T00:00:00.000Z'),
      positions: [],
      taxProfile: singleTaxProfile,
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
    expect(estimate.missingInputs).toEqual([]);
    expect(estimate.taxExplanation.description).toMatch(
      /abattement annuel de 4.?600.?€/,
    );
    expect(estimate.taxExplanation.description).toMatch(
      /9.?200.?€ pour un couple/,
    );
    expect(estimate.taxExplanation.description).toMatch(/7,5.?%/);
    expect(estimate.taxExplanation.description).toMatch(/18,6.?%/);
    expect(estimate.warnings.join(' ')).toContain(
      'L’estimation utilise l’historique fiscal disponible',
    );
  });

  it('uses the couple allowance for assurance-vie after eight years', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        estimatedAt: estimateDate,
        grossValue: '11000.00',
        openedAt: new Date('2018-05-10T00:00:00.000Z'),
        positions: [],
        taxProfile: coupleTaxProfile,
        transactions: [
          createTransaction({
            amount: '5000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 988400,
      estimatedTaxCents: 111600,
      missingInputs: [],
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
      status: 'estimated',
      taxableGainCents: 600000,
    });
  });

  it('marks assurance-vie estimates partial when premiums predate the post-2017 simplification', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      grossValue: '11000.00',
      openedAt: new Date('2016-05-10T00:00:00.000Z'),
      positions: [],
      taxProfile: singleTaxProfile,
      transactions: [
        createTransaction({
          amount: '5000.00',
          executedAt: new Date('2017-01-01T00:00:00.000Z'),
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      estimatedTaxCents: 122100,
      missingInputs: ['missing_life_insurance_premium_history'],
      status: 'partial',
    });
    expect(estimate.warnings.join(' ')).toContain(
      'Historique des versements assurance-vie incomplet',
    );
  });

  it('uses initial position openings as contribution basis for assurance-vie account estimates', () => {
    const commonInput = {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      grossValue: '11900.00',
      openedAt: new Date('2017-03-15T00:00:00.000Z'),
      positions: [],
      transactions: [
        createTransaction({
          amount: '6000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        }),
        createTransaction({
          amount: '5100.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    };

    expect(
      calculatePortfolioAccountTaxEstimate({
        ...commonInput,
        taxProfile: singleTaxProfile,
      }),
    ).toMatchObject({
      afterTaxValueCents: 1175120,
      estimatedTaxCents: 14880,
      taxableGainCents: 80000,
    });
    expect(
      calculatePortfolioAccountTaxEstimate({
        ...commonInput,
        taxProfile: coupleTaxProfile,
      }),
    ).toMatchObject({
      afterTaxValueCents: 1175120,
      estimatedTaxCents: 14880,
      taxableGainCents: 80000,
    });
  });

  it('uses assurance-vie fiscal history products and paid social contributions', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      grossValue: '20000.00',
      openedAt: new Date('2016-01-01T00:00:00.000Z'),
      positions: [],
      taxLots: [
        createTaxLot({
          amount: '6000.00',
          kind: 'LIFE_INSURANCE_POST_2017_PREMIUM',
          productType: 'UNIT_LINKED',
          taxRegime: 'LIFE_INSURANCE_POST_2017',
        }),
        createTaxLot({
          amount: '11900.00',
          kind: 'LIFE_INSURANCE_PRODUCT',
          productType: 'UNIT_LINKED',
          taxableProductAmount: '11900.00',
          taxRegime: 'LIFE_INSURANCE_POST_2017',
        }),
        createTaxLot({
          amount: '100.00',
          kind: 'LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID',
          productType: 'EURO_FUND',
          socialContributionsPaidAmount: '100.00',
          taxRegime: 'SOCIAL_CONTRIBUTIONS_ONLY',
        }),
      ],
      taxProfile: coupleTaxProfile,
      transactions: [
        createTransaction({
          amount: '18000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 1758410,
      calculationInputs: [
        { amountCents: 600000, label: 'Primes depuis le 27/09/2017' },
        { amountCents: 1190000, label: 'Produits taxables retenus' },
        { amountCents: 10000, label: 'Prélèvements sociaux déjà payés' },
      ],
      estimatedTaxCents: 241590,
      missingInputs: [],
      status: 'estimated',
      taxableGainCents: 1190000,
    });
  });

  it('summarizes assurance-vie fiscal history by regime and product nature', () => {
    expect(
      summarizeLifeInsuranceFiscalHistory([
        createTaxLot({
          amount: '6000.00',
          kind: 'LIFE_INSURANCE_POST_2017_PREMIUM',
          productType: 'UNIT_LINKED',
          taxRegime: 'LIFE_INSURANCE_POST_2017',
        }),
        createTaxLot({
          amount: '2000.00',
          kind: 'LIFE_INSURANCE_PRE_2017_PREMIUM',
          productType: 'EURO_FUND',
          taxRegime: 'LIFE_INSURANCE_PRE_2017',
        }),
        createTaxLot({
          kind: 'LIFE_INSURANCE_PRODUCT',
          productType: 'EURO_FUND',
          taxableProductAmount: '300.00',
          taxRegime: 'LIFE_INSURANCE_PRE_2017',
        }),
        createTaxLot({
          kind: 'LIFE_INSURANCE_PRODUCT',
          productType: 'UNIT_LINKED',
          taxableProductAmount: '700.00',
          taxRegime: 'LIFE_INSURANCE_POST_2017',
        }),
        createTaxLot({
          kind: 'LIFE_INSURANCE_PRODUCT',
          productType: 'OTHER',
          taxableProductAmount: '50.00',
          taxRegime: 'UNKNOWN',
        }),
        createTaxLot({
          kind: 'LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID',
          productType: 'EURO_FUND',
          socialContributionsPaidAmount: '100.00',
          taxRegime: 'SOCIAL_CONTRIBUTIONS_ONLY',
        }),
      ]),
    ).toEqual({
      hasHistoricalPremiums: true,
      hasUnknownProductNature: true,
      post2017PremiumCents: 600000,
      pre2017PremiumCents: 200000,
      productCentsByNature: {
        euroFund: 30000,
        otherOrUnknown: 5000,
        unitLinked: 70000,
      },
      productCentsByRegime: {
        post2017: 70000,
        pre2017: 30000,
        unknown: 5000,
      },
      socialContributionsPaidCents: 10000,
      taxableProductCents: 105000,
    });
  });

  it('estimates mature assurance-vie with known pre-2017 fiscal history', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      grossValue: '11000.00',
      openedAt: new Date('2014-01-01T00:00:00.000Z'),
      positions: [],
      taxLots: [
        createTaxLot({
          amount: '7000.00',
          kind: 'LIFE_INSURANCE_PRE_2017_PREMIUM',
          productType: 'EURO_FUND',
          taxRegime: 'LIFE_INSURANCE_PRE_2017',
        }),
        createTaxLot({
          amount: '3100.00',
          kind: 'LIFE_INSURANCE_PRODUCT',
          productType: 'EURO_FUND',
          taxableProductAmount: '3100.00',
          taxRegime: 'LIFE_INSURANCE_PRE_2017',
        }),
      ],
      taxProfile: singleTaxProfile,
      transactions: [],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      estimatedTaxCents: 57660,
      missingInputs: [],
      status: 'estimated',
      taxableGainCents: 310000,
    });
    expect(estimate.warnings.join(' ')).not.toContain('régime ancien');
  });

  it('keeps pre-eight-year assurance-vie with pre-2017 history partial', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: new Date('2024-01-01T00:00:00.000Z'),
      grossValue: '11000.00',
      openedAt: new Date('2017-01-01T00:00:00.000Z'),
      positions: [],
      taxLots: [
        createTaxLot({
          amount: '7000.00',
          acquiredAt: new Date('2017-01-02T00:00:00.000Z'),
          kind: 'LIFE_INSURANCE_PRE_2017_PREMIUM',
          productType: 'EURO_FUND',
          taxRegime: 'LIFE_INSURANCE_PRE_2017',
        }),
        createTaxLot({
          amount: '3100.00',
          acquiredAt: new Date('2024-01-01T00:00:00.000Z'),
          kind: 'LIFE_INSURANCE_PRODUCT',
          productType: 'EURO_FUND',
          taxableProductAmount: '3100.00',
          taxRegime: 'LIFE_INSURANCE_PRE_2017',
        }),
      ],
      taxProfile: singleTaxProfile,
      transactions: [],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      missingInputs: [],
      status: 'partial',
      taxableGainCents: 310000,
    });
    expect(estimate.warnings.join(' ')).toContain('régime ancien avant 8 ans');
  });

  it('keeps assurance-vie with unknown product regimes partial', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      grossValue: '11000.00',
      openedAt: new Date('2014-01-01T00:00:00.000Z'),
      positions: [],
      taxLots: [
        createTaxLot({
          amount: '7000.00',
          kind: 'LIFE_INSURANCE_POST_2017_PREMIUM',
          productType: 'UNIT_LINKED',
          taxRegime: 'LIFE_INSURANCE_POST_2017',
        }),
        createTaxLot({
          amount: '3100.00',
          kind: 'LIFE_INSURANCE_PRODUCT',
          productType: 'UNIT_LINKED',
          taxableProductAmount: '3100.00',
          taxRegime: 'UNKNOWN',
        }),
      ],
      taxProfile: singleTaxProfile,
      transactions: [],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      missingInputs: ['missing_life_insurance_premium_history'],
      status: 'partial',
      taxableGainCents: 310000,
    });
    expect(estimate.warnings.join(' ')).toContain('régime fiscal identifié');
  });

  it('marks assurance-vie estimates partial when the household status is missing', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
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
      }),
    ).toMatchObject({
      estimatedTaxCents: 122100,
      missingInputs: ['missing_tax_profile'],
      status: 'partial',
    });
  });

  it('uses the pre-eight-year assurance-vie rule before maturity', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2020-05-11T00:00:00.000Z'),
        positions: [],
        taxProfile: singleTaxProfile,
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

  it('applies profile capital loss carryforward to measurable CTO gains', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1600.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxProfile: {
          ...singleTaxProfile,
          capitalLossCarryforwardCents: 30000,
          capitalLossCarryforwardTaxYear: 2025,
        },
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
      afterTaxValueCents: 153720,
      estimatedTaxCents: 6280,
      status: 'partial',
      taxableGainCents: 20000,
    });
  });

  it('clamps CTO tax to zero when capital loss carryforward covers the gain', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1600.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxProfile: {
          ...singleTaxProfile,
          capitalLossCarryforwardCents: 50000,
          capitalLossCarryforwardTaxYear: 2025,
        },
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
      afterTaxValueCents: 160000,
      estimatedTaxCents: 0,
      status: 'partial',
      taxableGainCents: 0,
    });
  });

  it('applies yearly profile capital loss carryforwards to measurable CTO gains', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      estimatedAt: estimateDate,
      grossValue: '1600.00',
      openedAt: new Date('2020-01-01T00:00:00.000Z'),
      positions: [createPosition()],
      taxProfile: {
        ...singleTaxProfile,
        capitalLossCarryforwardBuckets: [
          { amountCents: 30000, taxYear: 2024 },
          { amountCents: 10000, taxYear: 2025 },
        ],
      },
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
          quantity: '10.00000000',
        }),
      ],
      valuationSnapshots: [createSnapshot({ value: '1500.00' })],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 156860,
      calculationInputs: [
        { amountCents: 150000, label: 'Valeur des positions retenue' },
        { amountCents: 100000, label: 'Prix de revient retenu' },
        {
          amountCents: 30000,
          label: 'Moins-values mobilières reportables 2024',
        },
        {
          amountCents: 10000,
          label: 'Moins-values mobilières reportables 2025',
        },
      ],
      estimatedTaxCents: 3140,
      status: 'partial',
      taxableGainCents: 10000,
    });
    expect(estimate.warnings.join(' ')).toContain(
      'Moins-values mobilières reportables retenues : 300.00 € imputés 2024 ; 100.00 € imputés 2025.',
    );
  });

  it('ignores expired profile capital loss carryforwards for CTO gains', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      estimatedAt: estimateDate,
      grossValue: '1600.00',
      openedAt: new Date('2020-01-01T00:00:00.000Z'),
      positions: [createPosition()],
      taxProfile: {
        ...singleTaxProfile,
        capitalLossCarryforwardCents: 50000,
        capitalLossCarryforwardTaxYear: 2015,
      },
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          portfolioPositionId: 'position-1',
          quantity: '10.00000000',
        }),
      ],
      valuationSnapshots: [createSnapshot({ value: '1500.00' })],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 144300,
      calculationInputs: [
        { amountCents: 150000, label: 'Valeur des positions retenue' },
        { amountCents: 100000, label: 'Prix de revient retenu' },
        {
          amountCents: 50000,
          label: 'Moins-values mobilières reportables 2015 ignorées',
        },
      ],
      estimatedTaxCents: 15700,
      status: 'partial',
      taxableGainCents: 50000,
    });
    expect(estimate.warnings.join(' ')).toContain(
      'Moins-values mobilières reportables 2015 ignorées',
    );
  });

  it('estimates CTO tax from remaining cost basis after a partial sell', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '900.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        transactions: [
          createTransaction({
            amount: '1000.00',
            createdAt: new Date('2024-01-01T00:00:00.000Z'),
            executedAt: new Date('2024-01-01T00:00:00.000Z'),
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '10.00000000',
          }),
          createTransaction({
            amount: '600.00',
            createdAt: new Date('2025-01-01T00:00:00.000Z'),
            executedAt: new Date('2025-01-01T00:00:00.000Z'),
            id: 'sell-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '4.00000000',
          }),
        ],
        valuationSnapshots: [createSnapshot({ value: '900.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: 80580,
      estimatedTaxCents: 9420,
      status: 'estimated',
      taxableGainCents: 30000,
    });
  });

  it('estimates CTO tax from fee-inclusive cost basis after a partial sell', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1380.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        transactions: [
          createTransaction({
            amount: '1010.00',
            createdAt: new Date('2024-01-01T00:00:00.000Z'),
            executedAt: new Date('2024-01-01T00:00:00.000Z'),
            feeAmount: '10.00',
            id: 'buy-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '10.00000000',
          }),
          createTransaction({
            amount: '480.00',
            createdAt: new Date('2025-01-01T00:00:00.000Z'),
            executedAt: new Date('2025-01-01T00:00:00.000Z'),
            feeAmount: '20.00',
            id: 'sell-1',
            kind: PORTFOLIO_TRANSACTION_KINDS.sell,
            portfolioPositionId: 'position-1',
            quantity: '4.00000000',
          }),
        ],
        valuationSnapshots: [createSnapshot({ value: '900.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: 128768,
      estimatedTaxCents: 9232,
      status: 'estimated',
      taxableGainCents: 29400,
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

  it('uses CTO fiscal history when transaction cost basis is not reliable', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1800.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            acquiredAt: new Date('2024-01-01T00:00:00.000Z'),
            amount: '1000.00',
            costBasisAmount: '1000.00',
            feeAmount: '20.00',
            kind: 'SECURITY_ACQUISITION',
          }),
        ],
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
      afterTaxValueCents: 164928,
      calculationInputs: [
        { amountCents: 150000, label: 'Valeur des positions retenue' },
        { amountCents: 102000, label: 'Prix de revient retenu' },
      ],
      estimatedTaxCents: 15072,
      status: 'estimated',
      taxableGainCents: 48000,
    });
  });

  it('uses CTO fiscal history quantity and unit price when cost basis is missing', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1800.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            amount: '0.00',
            costBasisAmount: null,
            feeAmount: '20.00',
            kind: 'SECURITY_ACQUISITION',
            quantity: '10',
            unitPrice: '100.00',
          }),
        ],
        transactions: [],
        valuationSnapshots: [createSnapshot({ value: '1500.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: 164928,
      calculationInputs: [
        { amountCents: 150000, label: 'Valeur des positions retenue' },
        { amountCents: 102000, label: 'Prix de revient retenu' },
      ],
      estimatedTaxCents: 15072,
      status: 'estimated',
      taxableGainCents: 48000,
    });
  });

  it('uses incoming transfer quantity and unit price as CTO cost basis', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1500.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            amount: '0.00',
            costBasisAmount: null,
            kind: 'TRANSFER_IN',
            quantity: '10',
            unitPrice: '100.00',
          }),
        ],
        transactions: [],
        valuationSnapshots: [createSnapshot({ value: '1500.00' })],
      }),
    ).toMatchObject({
      estimatedTaxCents: 15700,
      status: 'estimated',
      taxableGainCents: 50000,
    });
  });

  it('ignores future CTO fiscal history when estimating current cost basis', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1800.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            acquiredAt: new Date('2027-01-01T00:00:00.000Z'),
            amount: '1000.00',
            costBasisAmount: '1000.00',
            feeAmount: '20.00',
            kind: 'SECURITY_ACQUISITION',
          }),
        ],
        transactions: [],
        valuationSnapshots: [createSnapshot({ value: '1500.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: null,
      missingInputs: ['missing_fiscal_history_cost_basis'],
      status: 'partial',
      taxableGainCents: null,
    });
  });

  it('ignores future CTO transactions when estimating current cost basis', () => {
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
            executedAt: new Date('2027-01-01T00:00:00.000Z'),
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: '10.00000000',
          }),
        ],
        valuationSnapshots: [createSnapshot({ value: '1500.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: null,
      missingInputs: ['missing_cost_basis'],
      status: 'partial',
      taxableGainCents: null,
    });
  });

  it('uses CTO fiscal history disposals to reduce remaining cost basis', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1380.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            acquiredAt: new Date('2024-01-01T00:00:00.000Z'),
            amount: '1000.00',
            costBasisAmount: '1000.00',
            feeAmount: '20.00',
            kind: 'SECURITY_ACQUISITION',
          }),
          createTaxLot({
            acquiredAt: new Date('2025-01-01T00:00:00.000Z'),
            amount: '480.00',
            costBasisAmount: '400.00',
            feeAmount: '10.00',
            kind: 'SECURITY_DISPOSAL',
          }),
        ],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.buy,
            portfolioPositionId: 'position-1',
            quantity: null,
          }),
        ],
        valuationSnapshots: [createSnapshot({ value: '900.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: 129208,
      estimatedTaxCents: 8792,
      status: 'estimated',
      taxableGainCents: 28000,
    });
  });

  it('uses disposal quantity and unit price to reduce remaining CTO cost basis', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1380.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            acquiredAt: new Date('2024-01-01T00:00:00.000Z'),
            amount: '1000.00',
            costBasisAmount: '1000.00',
            feeAmount: '20.00',
            kind: 'SECURITY_ACQUISITION',
          }),
          createTaxLot({
            acquiredAt: new Date('2025-01-01T00:00:00.000Z'),
            amount: '480.00',
            costBasisAmount: null,
            kind: 'SECURITY_DISPOSAL',
            quantity: '4',
            unitPrice: '100.00',
          }),
        ],
        transactions: [],
        valuationSnapshots: [createSnapshot({ value: '900.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: 129208,
      estimatedTaxCents: 8792,
      status: 'estimated',
      taxableGainCents: 28000,
    });
  });

  it('uses FIFO fiscal lots to price CTO disposals when disposed PRU is missing', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1380.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            acquiredAt: new Date('2024-01-01T00:00:00.000Z'),
            amount: '1000.00',
            costBasisAmount: '1000.00',
            feeAmount: '20.00',
            kind: 'SECURITY_ACQUISITION',
            quantity: '10',
          }),
          createTaxLot({
            acquiredAt: new Date('2025-01-01T00:00:00.000Z'),
            amount: '480.00',
            costBasisAmount: null,
            kind: 'SECURITY_DISPOSAL',
            quantity: '4',
          }),
        ],
        transactions: [],
        valuationSnapshots: [createSnapshot({ value: '900.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: 128957,
      calculationInputs: [
        { amountCents: 90000, label: 'Valeur des positions retenue' },
        { amountCents: 61200, label: 'Prix de revient retenu' },
      ],
      estimatedTaxCents: 9043,
      status: 'estimated',
      taxableGainCents: 28800,
      warnings: [
        'Prix de revient CTO calculé en FIFO depuis l’historique fiscal disponible.',
        'Les cessions CTO déjà renseignées ajustent le PRU restant ; les moins-values reportables hors compte ne sont pas prises en compte.',
      ],
    });
  });

  it('uses FIFO across multiple CTO fiscal lots for partial disposals', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1380.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            acquiredAt: new Date('2023-01-01T00:00:00.000Z'),
            amount: '400.00',
            costBasisAmount: '400.00',
            id: 'lot-1',
            kind: 'SECURITY_ACQUISITION',
            quantity: '4',
          }),
          createTaxLot({
            acquiredAt: new Date('2024-01-01T00:00:00.000Z'),
            amount: '720.00',
            costBasisAmount: '720.00',
            id: 'lot-2',
            kind: 'SECURITY_ACQUISITION',
            quantity: '6',
          }),
          createTaxLot({
            acquiredAt: new Date('2025-01-01T00:00:00.000Z'),
            amount: '650.00',
            costBasisAmount: null,
            id: 'sell-1',
            kind: 'SECURITY_DISPOSAL',
            quantity: '5',
          }),
        ],
        transactions: [],
        valuationSnapshots: [createSnapshot({ value: '900.00' })],
      }),
    ).toMatchObject({
      calculationInputs: [
        { amountCents: 90000, label: 'Valeur des positions retenue' },
        { amountCents: 60000, label: 'Prix de revient retenu' },
      ],
      estimatedTaxCents: 9420,
      status: 'estimated',
      taxableGainCents: 30000,
      warnings: [
        'Prix de revient CTO calculé en FIFO depuis l’historique fiscal disponible.',
        'Les cessions CTO déjà renseignées ajustent le PRU restant ; les moins-values reportables hors compte ne sont pas prises en compte.',
      ],
    });
  });

  it('keeps CTO partial when FIFO disposals exceed available quantities', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1380.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            amount: '1000.00',
            costBasisAmount: '1000.00',
            kind: 'SECURITY_ACQUISITION',
            quantity: '4',
          }),
          createTaxLot({
            acquiredAt: new Date('2025-01-01T00:00:00.000Z'),
            amount: '800.00',
            costBasisAmount: null,
            kind: 'SECURITY_DISPOSAL',
            quantity: '5',
          }),
        ],
        transactions: [],
        valuationSnapshots: [createSnapshot({ value: '900.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: null,
      missingInputs: ['missing_fiscal_history_cost_basis'],
      status: 'partial',
      taxableGainCents: null,
    });
  });

  it('keeps CTO partial when fiscal history disposals have no cost basis', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1380.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            amount: '1000.00',
            costBasisAmount: '1000.00',
            kind: 'SECURITY_ACQUISITION',
          }),
          createTaxLot({
            acquiredAt: new Date('2025-01-01T00:00:00.000Z'),
            amount: '480.00',
            costBasisAmount: null,
            kind: 'SECURITY_DISPOSAL',
          }),
        ],
        transactions: [],
        valuationSnapshots: [createSnapshot({ value: '900.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: null,
      missingInputs: ['missing_fiscal_history_cost_basis'],
      status: 'partial',
      taxableGainCents: null,
    });
  });

  it('keeps CTO partial when fiscal history has an incoming transfer without cost basis', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1500.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            amount: '1200.00',
            costBasisAmount: null,
            kind: 'TRANSFER_IN',
          }),
        ],
        transactions: [],
        valuationSnapshots: [createSnapshot({ value: '1500.00' })],
      }),
    ).toMatchObject({
      afterTaxValueCents: null,
      missingInputs: ['missing_fiscal_history_cost_basis'],
      status: 'partial',
      taxableGainCents: null,
    });
  });

  it('does not fall back to transaction PRU when CTO fiscal history is incomplete', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        grossValue: '1500.00',
        openedAt: new Date('2020-01-01T00:00:00.000Z'),
        positions: [createPosition()],
        taxLots: [
          createTaxLot({
            amount: '0.00',
            costBasisAmount: null,
            kind: 'TRANSFER_IN',
            quantity: '10',
          }),
        ],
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
      afterTaxValueCents: null,
      estimatedTaxCents: null,
      missingInputs: ['missing_fiscal_history_cost_basis'],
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

  it('uses complete crypto acquisition history without a missing-disposal input', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      estimatedAt: estimateDate,
      grossValue: '1700.00',
      openedAt: new Date('2022-01-01T00:00:00.000Z'),
      positions: [
        createPosition({ assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto }),
      ],
      taxLots: [
        createTaxLot({
          amount: '1000.00',
          costBasisAmount: '1000.00',
          feeAmount: '20.00',
          kind: 'CRYPTO_ACQUISITION',
          productType: 'CRYPTO_ASSET',
        }),
      ],
      transactions: [],
      valuationSnapshots: [createSnapshot({ value: '1500.00' })],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 154928,
      confidence: 'low',
      estimatedTaxCents: 15072,
      missingInputs: [],
      status: 'partial',
      taxableGainCents: 48000,
    });
    expect(estimate.warnings.join(' ')).toContain('fiscalité crypto réelle');
  });

  it('uses global crypto acquisition history even when imported rows are not tied to positions', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      estimatedAt: estimateDate,
      grossValue: '1700.00',
      openedAt: new Date('2022-01-01T00:00:00.000Z'),
      positions: [
        createPosition({ assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto }),
      ],
      taxLots: [
        createTaxLot({
          amount: '1000.00',
          costBasisAmount: '1000.00',
          feeAmount: '20.00',
          kind: 'CRYPTO_ACQUISITION',
          portfolioPositionId: null,
          productType: 'CRYPTO_ASSET',
        }),
      ],
      transactions: [],
      valuationSnapshots: [createSnapshot({ value: '1700.00' })],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 148648,
      estimatedTaxCents: 21352,
      missingInputs: [],
      status: 'partial',
      taxableGainCents: 68000,
    });
  });

  it('keeps crypto conversion history estimable when acquisition basis is complete', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      estimatedAt: estimateDate,
      grossValue: '1500.00',
      openedAt: new Date('2022-01-01T00:00:00.000Z'),
      positions: [
        createPosition({ assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto }),
      ],
      taxLots: [
        createTaxLot({
          amount: '1000.00',
          costBasisAmount: '1000.00',
          kind: 'CRYPTO_ACQUISITION',
          productType: 'CRYPTO_ASSET',
        }),
        createTaxLot({
          amount: '200.00',
          costBasisAmount: null,
          kind: 'CRYPTO_CONVERSION',
          productType: 'CRYPTO_ASSET',
        }),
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
      estimatedTaxCents: 15700,
      missingInputs: [],
      status: 'partial',
      taxableGainCents: 50000,
    });
  });

  it('reduces crypto acquisition basis after complete disposals', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      estimatedAt: estimateDate,
      grossValue: '1500.00',
      openedAt: new Date('2022-01-01T00:00:00.000Z'),
      positions: [
        createPosition({ assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto }),
      ],
      taxLots: [
        createTaxLot({
          amount: '1000.00',
          costBasisAmount: '1000.00',
          kind: 'CRYPTO_ACQUISITION',
          productType: 'CRYPTO_ASSET',
        }),
        createTaxLot({
          amount: '300.00',
          kind: 'CRYPTO_DISPOSAL',
          metadata: {
            cryptoDisposal: {
              globalAcquisitionCostAmount: '1000.00',
              globalPortfolioValueBeforeDisposalAmount: '1500.00',
            },
          },
          productType: 'CRYPTO_ASSET',
        }),
      ],
      transactions: [],
      valuationSnapshots: [createSnapshot({ value: '1500.00' })],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 128020,
      calculationInputs: [
        { amountCents: 150000, label: 'Valeur des positions retenue' },
        { amountCents: 80000, label: 'Prix de revient retenu' },
      ],
      estimatedTaxCents: 21980,
      missingInputs: [],
      status: 'partial',
      taxableGainCents: 70000,
    });
    expect(estimate.missingInputs).not.toContain(
      'missing_crypto_disposal_history',
    );
  });

  it('keeps crypto partial when disposal cost shares exceed known acquisitions', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      estimatedAt: estimateDate,
      grossValue: '1500.00',
      openedAt: new Date('2022-01-01T00:00:00.000Z'),
      positions: [
        createPosition({ assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto }),
      ],
      taxLots: [
        createTaxLot({
          amount: '100.00',
          costBasisAmount: '100.00',
          kind: 'CRYPTO_ACQUISITION',
          productType: 'CRYPTO_ASSET',
        }),
        createTaxLot({
          amount: '300.00',
          kind: 'CRYPTO_DISPOSAL',
          metadata: {
            cryptoDisposal: {
              globalAcquisitionCostAmount: '1000.00',
              globalPortfolioValueBeforeDisposalAmount: '1500.00',
            },
          },
          productType: 'CRYPTO_ASSET',
        }),
      ],
      transactions: [],
      valuationSnapshots: [createSnapshot({ value: '1500.00' })],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: null,
      estimatedTaxCents: null,
      missingInputs: ['missing_crypto_liquidation_basis'],
      status: 'partial',
      taxableGainCents: null,
    });
  });

  it('summarizes crypto fiscal history taxable events', () => {
    expect(
      summarizeCryptoFiscalHistory([
        createTaxLot({
          amount: '1000.00',
          costBasisAmount: '1020.00',
          kind: 'CRYPTO_ACQUISITION',
          productType: 'CRYPTO_ASSET',
        }),
        createTaxLot({
          amount: '200.00',
          kind: 'CRYPTO_CONVERSION',
          productType: 'CRYPTO_ASSET',
        }),
        createTaxLot({
          amount: '300.00',
          feeAmount: '5.00',
          kind: 'CRYPTO_DISPOSAL',
          metadata: {
            cryptoDisposal: {
              globalAcquisitionCostAmount: '600.00',
              globalPortfolioValueBeforeDisposalAmount: '1000.00',
            },
          },
          productType: 'CRYPTO_ASSET',
        }),
        createTaxLot({
          amount: '120.00',
          kind: 'CRYPTO_DISPOSAL',
          productType: 'CRYPTO_ASSET',
        }),
      ]),
    ).toEqual({
      acquisitionCents: 102000,
      completeDisposalCount: 1,
      conversionCount: 1,
      disposalAllocatedCostBasisCents: 17700,
      disposalCount: 2,
      disposalTaxableGainCents: 11800,
      hasTaxableEvents: true,
      incompleteDisposalCount: 1,
    });
  });

  it('does not treat crypto-to-crypto conversions as taxable events', () => {
    expect(
      summarizeCryptoFiscalHistory([
        createTaxLot({
          amount: '1000.00',
          costBasisAmount: '1020.00',
          kind: 'CRYPTO_ACQUISITION',
          productType: 'CRYPTO_ASSET',
        }),
        createTaxLot({
          amount: '200.00',
          kind: 'CRYPTO_CONVERSION',
          productType: 'CRYPTO_ASSET',
        }),
      ]),
    ).toMatchObject({
      completeDisposalCount: 0,
      conversionCount: 1,
      disposalCount: 0,
      hasTaxableEvents: false,
      incompleteDisposalCount: 0,
    });
  });

  it('calculates a French crypto disposal taxable gain from global portfolio inputs', () => {
    expect(
      calculateFrenchCryptoDisposalTaxableGain({
        disposalFeeCents: 1000,
        disposalProceedsCents: 500000,
        globalAcquisitionCostCents: 600000,
        globalPortfolioValueBeforeDisposalCents: 1000000,
      }),
    ).toEqual({
      status: 'complete',
      taxableGainCents: 199600,
      taxablePortfolioCostShareCents: 299400,
    });
  });

  it('supports French crypto disposal losses', () => {
    expect(
      calculateFrenchCryptoDisposalTaxableGain({
        disposalProceedsCents: 100000,
        globalAcquisitionCostCents: 1200000,
        globalPortfolioValueBeforeDisposalCents: 1000000,
      }),
    ).toEqual({
      status: 'complete',
      taxableGainCents: -20000,
      taxablePortfolioCostShareCents: 120000,
    });
  });

  it('rejects French crypto disposal calculation when required global inputs are missing', () => {
    expect(
      calculateFrenchCryptoDisposalTaxableGain({
        disposalFeeCents: -1,
        disposalProceedsCents: 0,
        globalAcquisitionCostCents: -1,
        globalPortfolioValueBeforeDisposalCents: 0,
      }),
    ).toEqual({
      missingInputs: [
        'disposalProceedsCents',
        'globalAcquisitionCostCents',
        'globalPortfolioValueBeforeDisposalCents',
        'disposalFeeCents',
      ],
      status: 'incomplete',
    });
  });

  it('rejects French crypto disposal calculation when proceeds exceed portfolio value', () => {
    expect(
      calculateFrenchCryptoDisposalTaxableGain({
        disposalProceedsCents: 1200000,
        globalAcquisitionCostCents: 600000,
        globalPortfolioValueBeforeDisposalCents: 1000000,
      }),
    ).toEqual({
      missingInputs: ['disposalProceedsWithinPortfolioValue'],
      status: 'incomplete',
    });
  });

  it('rejects French crypto disposal calculation when fees exceed proceeds', () => {
    expect(
      calculateFrenchCryptoDisposalTaxableGain({
        disposalFeeCents: 120000,
        disposalProceedsCents: 100000,
        globalAcquisitionCostCents: 600000,
        globalPortfolioValueBeforeDisposalCents: 1000000,
      }),
    ).toEqual({
      missingInputs: ['disposalFeeWithinProceeds'],
      status: 'incomplete',
    });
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

  it('estimates a pre-2018 PEL before twelve years with income tax exempt and social contributions', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pel,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2015-05-11T00:00:00.000Z'),
        positions: [],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 116280,
      calculationInputs: [
        { amountCents: 100000, label: 'Versements nets retenus' },
      ],
      estimatedTaxCents: 3720,
      ruleId: 'HOUSING_SAVINGS_IR_EXEMPT_2026',
      status: 'estimated',
      taxableGainCents: 20000,
    });
  });

  it('estimates a pre-2018 PEL after twelve years with PFU-style taxation', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pel,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2014-05-10T00:00:00.000Z'),
        positions: [],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 113720,
      estimatedTaxCents: 6280,
      ruleId: 'HOUSING_SAVINGS_TAXABLE_2026',
      status: 'estimated',
      taxableGainCents: 20000,
    });
  });

  it('uses the exact PEL twelve-year threshold', () => {
    const commonInput = {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pel,
      grossValue: '1200.00',
      openedAt: new Date('2014-05-10T00:00:00.000Z'),
      positions: [],
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    };

    expect(
      calculatePortfolioAccountTaxEstimate({
        ...commonInput,
        estimatedAt: new Date('2026-05-09T00:00:00.000Z'),
      }),
    ).toMatchObject({
      estimatedTaxCents: 3720,
      ruleId: 'HOUSING_SAVINGS_IR_EXEMPT_2026',
    });
    expect(
      calculatePortfolioAccountTaxEstimate({
        ...commonInput,
        estimatedAt: new Date('2026-05-10T00:00:00.000Z'),
      }),
    ).toMatchObject({
      estimatedTaxCents: 6280,
      ruleId: 'HOUSING_SAVINGS_TAXABLE_2026',
    });
  });

  it('uses the exact 2018 opening threshold for PEL', () => {
    const commonInput = {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pel,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      positions: [],
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    };

    expect(
      calculatePortfolioAccountTaxEstimate({
        ...commonInput,
        openedAt: new Date('2017-12-31T00:00:00.000Z'),
      }),
    ).toMatchObject({
      estimatedTaxCents: 3720,
      ruleId: 'HOUSING_SAVINGS_IR_EXEMPT_2026',
    });
    expect(
      calculatePortfolioAccountTaxEstimate({
        ...commonInput,
        openedAt: new Date('2018-01-01T00:00:00.000Z'),
      }),
    ).toMatchObject({
      estimatedTaxCents: 6280,
      ruleId: 'HOUSING_SAVINGS_TAXABLE_2026',
    });
  });

  it('estimates CEL tax from the 2018 opening-date regime', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.cel,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2017-12-31T00:00:00.000Z'),
        positions: [],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 116280,
      estimatedTaxCents: 3720,
      ruleId: 'HOUSING_SAVINGS_IR_EXEMPT_2026',
      status: 'estimated',
      taxableGainCents: 20000,
    });
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.cel,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2018-01-01T00:00:00.000Z'),
        positions: [],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 113720,
      estimatedTaxCents: 6280,
      ruleId: 'HOUSING_SAVINGS_TAXABLE_2026',
      status: 'estimated',
      taxableGainCents: 20000,
    });
  });

  it('does not tax PEL or CEL without positive gain', () => {
    for (const accountKind of [
      PORTFOLIO_ACCOUNT_KINDS.pel,
      PORTFOLIO_ACCOUNT_KINDS.cel,
    ]) {
      expect(
        calculatePortfolioAccountTaxEstimate({
          accountKind,
          estimatedAt: estimateDate,
          grossValue: '900.00',
          openedAt: new Date('2018-01-01T00:00:00.000Z'),
          positions: [],
          transactions: [
            createTransaction({
              amount: '1000.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            }),
          ],
          valuationSnapshots: [],
        }),
      ).toMatchObject({
        afterTaxValueCents: 90000,
        estimatedTaxCents: 0,
        taxableGainCents: 0,
      });
    }
  });

  it('keeps PER account tax not estimable', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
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

  it('keeps PER deducted capital account tax partial without marginal income tax rate', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 113720,
      confidence: 'low',
      estimatedTaxCents: 6280,
      missingInputs: ['missing_marginal_income_tax_rate'],
      ruleId: 'PER_CAPITAL_GAIN_2026',
      status: 'partial',
      taxableGainCents: 20000,
    });
    expect(estimate.warnings.join(' ')).toContain('taux marginal d’imposition');
  });

  it('uses marginal income tax rate for PER deducted capital contributions', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      taxProfile: tmi30TaxProfile,
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 83720,
      confidence: 'medium',
      estimatedTaxCents: 36280,
      missingInputs: [],
      ruleId: 'PER_CAPITAL_GAIN_2026',
      status: 'estimated',
      taxableGainCents: 20000,
    });
  });

  it('summarizes PER fiscal history by contribution compartment', () => {
    expect(
      summarizePerFiscalHistory([
        createTaxLot({
          amount: '6000.00',
          kind: 'PER_DEDUCTED_PAYMENT',
          taxRegime: 'DEDUCTED_CONTRIBUTION',
        }),
        createTaxLot({
          amount: '3000.00',
          kind: 'PER_NON_DEDUCTED_PAYMENT',
          taxRegime: 'NON_DEDUCTED_CONTRIBUTION',
        }),
        createTaxLot({
          amount: '1000.00',
          kind: 'PER_EMPLOYER_PAYMENT',
          taxRegime: 'DEDUCTED_CONTRIBUTION',
        }),
      ]),
    ).toEqual({
      deductedContributionCents: 600000,
      employerContributionCents: 100000,
      nonDeductedContributionCents: 300000,
      totalContributionCents: 1000000,
    });
  });

  it('uses PER fiscal history compartments when capital contribution settings are missing', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '12000.00',
      openedAt: new Date('2022-01-01T00:00:00.000Z'),
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      taxLots: [
        createTaxLot({
          amount: '6000.00',
          kind: 'PER_DEDUCTED_PAYMENT',
          taxRegime: 'DEDUCTED_CONTRIBUTION',
        }),
        createTaxLot({
          amount: '4000.00',
          kind: 'PER_NON_DEDUCTED_PAYMENT',
          taxRegime: 'NON_DEDUCTED_CONTRIBUTION',
        }),
      ],
      taxProfile: tmi30TaxProfile,
      transactions: [],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 957200,
      calculationInputs: [
        { amountCents: 600000, label: 'Versements déduits retenus' },
        { amountCents: 400000, label: 'Versements non déduits retenus' },
      ],
      estimatedTaxCents: 242800,
      missingInputs: [],
      ruleId: 'PER_CAPITAL_GAIN_2026',
      status: 'estimated',
      taxableGainCents: 200000,
    });
  });

  it('does not tax PER non-deducted capital contributions even when TMI is set', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      taxProfile: tmi30TaxProfile,
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 113720,
      confidence: 'medium',
      estimatedTaxCents: 6280,
      missingInputs: [],
      ruleId: 'PER_CAPITAL_GAIN_2026',
      status: 'estimated',
      taxableGainCents: 20000,
    });
  });

  it('keeps PER mixed capital contribution treatment partial until contribution split is known', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      taxProfile: tmi30TaxProfile,
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 113720,
      confidence: 'low',
      estimatedTaxCents: 6280,
      missingInputs: ['missing_per_contribution_split'],
      ruleId: 'PER_CAPITAL_GAIN_2026',
      status: 'partial',
      taxableGainCents: 20000,
    });
  });

  it('uses the deducted contribution split for PER mixed capital contributions', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
      perDeductedContributionShareBps: 6000,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      taxProfile: tmi30TaxProfile,
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 95720,
      confidence: 'medium',
      estimatedTaxCents: 24280,
      missingInputs: [],
      ruleId: 'PER_CAPITAL_GAIN_2026',
      status: 'estimated',
      taxableGainCents: 20000,
    });
    expect(estimate.warnings.join(' ')).toContain('60');
  });

  it('keeps PER mixed capital tax partial when the split is known but TMI is missing', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
      perDeductedContributionShareBps: 6000,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 113720,
      confidence: 'low',
      estimatedTaxCents: 6280,
      missingInputs: ['missing_marginal_income_tax_rate'],
      ruleId: 'PER_CAPITAL_GAIN_2026',
      status: 'partial',
      taxableGainCents: 20000,
    });
  });

  it('requires complete PER life annuity assumptions before estimating annuity tax', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: null,
      estimatedTaxCents: null,
      missingInputs: [
        'missing_marginal_income_tax_rate',
        'missing_per_annuity_type',
        'missing_per_annuity_start_age',
      ],
      status: 'not_estimable',
    });
    expect(estimate.warnings.join(' ')).toContain('type de rente PER');
  });

  it('partially estimates PER deducted life annuity tax with pension allowance and social taxable fraction', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perAnnuityStartAge: 64,
      perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
      taxProfile: tmi30TaxProfile,
      transactions: [],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 79344,
      confidence: 'low',
      estimatedTaxCents: 40656,
      missingInputs: [],
      ruleId: 'PER_LIFE_ANNUITY_2026',
      status: 'partial',
      taxableGainCents: 108000,
    });
    expect(estimate.warnings.join(' ')).toContain('Versements déduits');
  });

  it('partially estimates PER non-deducted life annuity tax on the age-based taxable fraction', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perAnnuityStartAge: 64,
      perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
      taxProfile: tmi30TaxProfile,
      transactions: [],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 97344,
      confidence: 'low',
      estimatedTaxCents: 22656,
      missingInputs: [],
      ruleId: 'PER_LIFE_ANNUITY_2026',
      status: 'partial',
      taxableGainCents: 48000,
    });
    expect(estimate.warnings.join(' ')).toContain('Versements non déduits');
  });

  it.each([
    [49, 12040],
    [50, 8600],
    [60, 6880],
    [70, 5160],
  ])(
    'uses the PER life annuity taxable fraction threshold at age %s',
    (perAnnuityStartAge, expectedTaxCents) => {
      const estimate = calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
        estimatedAt: estimateDate,
        grossValue: '1000.00',
        openedAt: new Date('2015-01-01T00:00:00.000Z'),
        perAnnuityStartAge,
        perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
        positions: [],
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
        taxProfile: {
          ...tmi30TaxProfile,
          marginalIncomeTaxRate: 0,
        },
        transactions: [],
        valuationSnapshots: [],
      });

      expect(estimate).toMatchObject({
        estimatedTaxCents: expectedTaxCents,
        status: 'partial',
      });
    },
  );

  it('keeps PER mixed life annuity tax not estimable until contribution split is known', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perAnnuityStartAge: 64,
      perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
      taxProfile: tmi30TaxProfile,
      transactions: [],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: null,
      estimatedTaxCents: null,
      missingInputs: ['missing_per_contribution_split'],
      status: 'not_estimable',
    });
    expect(estimate.warnings.join(' ')).toContain('répartition');
  });

  it('uses the deducted contribution split for PER mixed life annuity tax', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perAnnuityStartAge: 64,
      perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
      perDeductedContributionShareBps: 6000,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
      taxProfile: tmi30TaxProfile,
      transactions: [],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 86544,
      confidence: 'low',
      estimatedTaxCents: 33456,
      missingInputs: [],
      ruleId: 'PER_LIFE_ANNUITY_2026',
      status: 'partial',
      taxableGainCents: 84000,
    });
    expect(estimate.warnings.join(' ')).toContain('60');
  });

  it('does not tax PER capital accounts without a positive measurable gain', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
        estimatedAt: estimateDate,
        grossValue: '900.00',
        openedAt: new Date('2015-01-01T00:00:00.000Z'),
        perContributionDeductibility:
          PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
        positions: [],
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 90000,
      estimatedTaxCents: 0,
      ruleId: 'PER_CAPITAL_GAIN_2026',
      status: 'estimated',
      taxableGainCents: 0,
    });
  });

  it('requires a PEE exit mode before estimating account tax', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2015-01-01T00:00:00.000Z'),
        positions: [],
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: null,
      estimatedTaxCents: null,
      missingInputs: ['missing_exit_mode'],
      notEstimableReason: 'requires_tax_profile',
      status: 'not_estimable',
    });
  });

  it.each([
    PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
    PORTFOLIO_TAX_EXIT_MODES.earlyRelease,
  ])('estimates PEE account tax for %s', (taxExitMode) => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2015-01-01T00:00:00.000Z'),
        positions: [],
        taxExitMode,
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 116560,
      estimatedTaxCents: 3440,
      ruleId: 'EMPLOYEE_SAVINGS_CAPITAL_GAIN_2026',
      status: 'estimated',
      taxableGainCents: 20000,
    });
  });

  it('summarizes employee savings fiscal history availability and products', () => {
    expect(
      summarizeEmployeeSavingsFiscalHistory(
        [
          createTaxLot({
            amount: '1000.00',
            availableAt: new Date('2026-01-01T00:00:00.000Z'),
            kind: 'EMPLOYEE_SAVINGS_PAYMENT',
            productType: 'EMPLOYEE_SAVINGS_UNIT',
            taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
          }),
          createTaxLot({
            amount: '500.00',
            availableAt: new Date('2027-01-01T00:00:00.000Z'),
            kind: 'EMPLOYEE_SAVINGS_PAYMENT',
            productType: 'EMPLOYEE_SAVINGS_UNIT',
            taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
          }),
          createTaxLot({
            amount: '250.00',
            availableAt: null,
            kind: 'EMPLOYEE_SAVINGS_PAYMENT',
            productType: 'EMPLOYEE_SAVINGS_UNIT',
            taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
          }),
          createTaxLot({
            kind: 'EMPLOYEE_SAVINGS_PRODUCT',
            productType: 'EMPLOYEE_SAVINGS_UNIT',
            taxableProductAmount: '120.00',
            taxRegime: 'SOCIAL_CONTRIBUTIONS_ONLY',
          }),
        ],
        estimateDate,
      ),
    ).toEqual({
      availablePaymentCents: 100000,
      lockedPaymentCents: 50000,
      productCents: 12000,
      totalPaymentCents: 175000,
      unknownAvailabilityPaymentCents: 25000,
    });
  });

  it('uses employee savings fiscal history products for account tax', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
      estimatedAt: estimateDate,
      grossValue: '1700.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
      taxLots: [
        createTaxLot({
          amount: '1000.00',
          availableAt: new Date('2026-01-01T00:00:00.000Z'),
          kind: 'EMPLOYEE_SAVINGS_PAYMENT',
          productType: 'EMPLOYEE_SAVINGS_UNIT',
          taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
        }),
        createTaxLot({
          amount: '500.00',
          availableAt: new Date('2027-01-01T00:00:00.000Z'),
          kind: 'EMPLOYEE_SAVINGS_PAYMENT',
          productType: 'EMPLOYEE_SAVINGS_UNIT',
          taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
        }),
        createTaxLot({
          kind: 'EMPLOYEE_SAVINGS_PRODUCT',
          productType: 'EMPLOYEE_SAVINGS_UNIT',
          taxableProductAmount: '120.00',
          taxRegime: 'SOCIAL_CONTRIBUTIONS_ONLY',
        }),
      ],
      transactions: [],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      afterTaxValueCents: 167936,
      calculationInputs: [
        { amountCents: 100000, label: 'Versements disponibles retenus' },
        { amountCents: 50000, label: 'Versements encore bloqués' },
        { amountCents: 12000, label: 'Produits taxables retenus' },
      ],
      estimatedTaxCents: 2064,
      ruleId: 'EMPLOYEE_SAVINGS_CAPITAL_GAIN_2026',
      status: 'partial',
      taxableGainCents: 12000,
    });
    expect(estimate.warnings.join(' ')).toContain(
      'date de disponibilité future',
    );
  });

  it('keeps employee savings partial when availability dates are missing', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
      estimatedAt: estimateDate,
      grossValue: '1300.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
      taxLots: [
        createTaxLot({
          amount: '1000.00',
          availableAt: null,
          kind: 'EMPLOYEE_SAVINGS_PAYMENT',
          productType: 'EMPLOYEE_SAVINGS_UNIT',
          taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
        }),
      ],
      transactions: [],
      valuationSnapshots: [],
    });

    expect(estimate).toMatchObject({
      calculationInputs: [
        {
          amountCents: 100000,
          label: 'Versements sans date de disponibilité',
        },
      ],
      missingInputs: ['missing_employee_savings_availability'],
      status: 'partial',
      taxableGainCents: 30000,
    });
    expect(estimate.warnings.join(' ')).toContain('date de disponibilité');
  });

  it('does not estimate PEE account tax for a capital exit mode', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2015-01-01T00:00:00.000Z'),
        positions: [],
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: null,
      estimatedTaxCents: null,
      missingInputs: [],
      notEstimableReason: 'unsupported_tax_case',
      status: 'not_estimable',
    });
  });

  it.each([
    PORTFOLIO_TAX_EXIT_MODES.capital,
    PORTFOLIO_TAX_EXIT_MODES.earlyRelease,
  ])('estimates PERCO account tax for %s', (taxExitMode) => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.perco,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2015-01-01T00:00:00.000Z'),
        positions: [],
        taxExitMode,
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: 116560,
      estimatedTaxCents: 3440,
      ruleId: 'EMPLOYEE_SAVINGS_CAPITAL_GAIN_2026',
      status: 'estimated',
      taxableGainCents: 20000,
    });
  });

  it('keeps PERCO annuity account tax not estimable', () => {
    expect(
      calculatePortfolioAccountTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.perco,
        estimatedAt: estimateDate,
        grossValue: '1200.00',
        openedAt: new Date('2015-01-01T00:00:00.000Z'),
        positions: [],
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
        transactions: [
          createTransaction({
            amount: '1000.00',
            kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          }),
        ],
        valuationSnapshots: [],
      }),
    ).toMatchObject({
      afterTaxValueCents: null,
      estimatedTaxCents: null,
      missingInputs: [],
      notEstimableReason: 'unsupported_tax_case',
      ruleLabel: 'Sortie en rente non estimée',
      status: 'not_estimable',
    });
  });

  it('does not tax PEE or PERCO accounts without a positive gain', () => {
    for (const [accountKind, taxExitMode] of [
      [PORTFOLIO_ACCOUNT_KINDS.pee, PORTFOLIO_TAX_EXIT_MODES.standardUnlocking],
      [PORTFOLIO_ACCOUNT_KINDS.perco, PORTFOLIO_TAX_EXIT_MODES.capital],
    ] as const) {
      expect(
        calculatePortfolioAccountTaxEstimate({
          accountKind,
          estimatedAt: estimateDate,
          grossValue: '900.00',
          openedAt: new Date('2015-01-01T00:00:00.000Z'),
          positions: [],
          taxExitMode,
          transactions: [
            createTransaction({
              amount: '1000.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
            }),
          ],
          valuationSnapshots: [],
        }),
      ).toMatchObject({
        afterTaxValueCents: 90000,
        estimatedTaxCents: 0,
        ruleId: 'EMPLOYEE_SAVINGS_CAPITAL_GAIN_2026',
        status: 'partial',
        taxableGainCents: 0,
      });
    }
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

  it.each([
    ['PEA', PORTFOLIO_ACCOUNT_KINDS.pea],
    ['PEA-PME', PORTFOLIO_ACCOUNT_KINDS.peaPme],
  ])(
    'estimates %s liquidation gain from net contributions after withdrawals',
    (_label, accountKind) => {
      expect(
        calculatePortfolioAccountTaxEstimate({
          accountKind,
          estimatedAt: estimateDate,
          grossValue: '1200.00',
          openedAt: new Date('2020-05-10T00:00:00.000Z'),
          positions: [],
          transactions: [
            createTransaction({
              amount: '1000.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
            }),
            createTransaction({
              amount: '200.00',
              kind: PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
            }),
          ],
          valuationSnapshots: [],
        }),
      ).toMatchObject({
        afterTaxValueCents: 112560,
        estimatedTaxCents: 7440,
        ruleId: 'PFU_2026_CAPITAL_INCOME',
        status: 'estimated',
        taxableGainCents: 40000,
      });
    },
  );

  it('keeps non-estimable gross value separate in portfolio summaries', () => {
    expect(
      calculatePortfolioTaxEstimate([
        {
          afterTaxValueCents: 90000,
          confidence: 'medium',
          estimatedTaxCents: 10000,
          grossValueCents: 100000,
          missingInputs: [],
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
          missingInputs: ['missing_cost_basis'],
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

  it('builds account calculation method details from the computed estimate', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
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
    });

    expect(
      createPortfolioAccountTaxCalculationMethod(estimate, {
        estimatedAt: estimateDate,
      }),
    ).toEqual({
      afterTaxAmountCents: 113720,
      calculationInputs: [
        { amountCents: 100000, label: 'Versements nets retenus' },
      ],
      confidence: 'medium',
      estimatedAt: estimateDate,
      estimatedTaxCents: 6280,
      grossAmountCents: 120000,
      missingInputs: [],
      ruleInputs: [
        { label: 'Taux forfaitaire total', value: '31,4 %' },
        { label: 'Impôt sur le revenu', value: '12,8 %' },
        { label: 'Prélèvements sociaux', value: '18,6 %' },
      ],
      ruleSourceNotes: expect.arrayContaining([
        expect.objectContaining({
          label: 'Impots.gouv - valeurs mobilières, PFU 2026',
        }),
      ]),
      ruleEffectiveFrom: '2026-01-01',
      ruleEffectiveTo: null,
      ruleDisplayLabel: 'PFU 2026 sur revenus et plus-values mobilières',
      ruleId: 'PFU_2026_CAPITAL_INCOME',
      ruleIsEffectiveOnEstimateDate: true,
      ruleLabel: 'PEA de moins de 5 ans : PFU estimé sur les gains',
      scenario: 'FULL_LIQUIDATION_TODAY',
      status: 'estimated',
      taxDataCompleteness: 'complete',
      taxableGainCents: 20000,
      warnings: expect.any(Array),
    });
  });

  it('builds unrealized-gain calculation method details from the computed estimate', () => {
    const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      estimatedAt: estimateDate,
      openedAt: new Date('2020-05-10T00:00:00.000Z'),
      unrealizedGainLoss: {
        amount: '500.00',
        costBasisTotal: '1000.00',
        currentValueTotal: '1500.00',
        excludedCashAccountNames: [],
        excludedCashValueTotal: '0.00',
        excludedUnmeasurablePositions: [],
        excludedUnmeasurablePositionsCount: 0,
        excludedUnmeasurableValueTotal: '0.00',
        rate: 0.5,
      },
    });

    expect(
      createPortfolioUnrealizedGainTaxCalculationMethod(estimate, {
        estimatedAt: estimateDate,
      }),
    ).toEqual({
      afterTaxAmountCents: 40700,
      calculationInputs: [
        {
          amountCents: 150000,
          label: 'Valeur retenue des positions et supports',
        },
        { amountCents: 100000, label: 'Prix de revient retenu' },
      ],
      confidence: 'medium',
      estimatedAt: estimateDate,
      estimatedTaxCents: 9300,
      grossAmountCents: 50000,
      missingInputs: [],
      ruleInputs: [
        { label: 'Taux forfaitaire total', value: '31,4 %' },
        { label: 'Impôt sur le revenu', value: '12,8 %' },
        { label: 'Prélèvements sociaux', value: '18,6 %' },
      ],
      ruleSourceNotes: expect.arrayContaining([
        expect.objectContaining({
          label: 'Impots.gouv - valeurs mobilières, PFU 2026',
        }),
      ]),
      ruleEffectiveFrom: '2026-01-01',
      ruleEffectiveTo: null,
      ruleDisplayLabel: 'PFU 2026 sur revenus et plus-values mobilières',
      ruleId: 'PFU_2026_CAPITAL_INCOME',
      ruleIsEffectiveOnEstimateDate: true,
      ruleLabel:
        'PEA de plus de 5 ans : impôt sur le revenu estimé à 0 €, prélèvements sociaux estimés sur les gains',
      scenario: 'FULL_LIQUIDATION_TODAY',
      status: 'estimated',
      taxDataCompleteness: 'complete',
      taxableGainCents: 50000,
      warnings: expect.any(Array),
    });
  });

  it('flags calculation methods when the rule is outside the estimate date', () => {
    const estimate = calculatePortfolioAccountTaxEstimate({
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
    });

    const methodBeforeRuleEffectiveDate =
      createPortfolioAccountTaxCalculationMethod(estimate, {
        estimatedAt: new Date('2025-12-31T00:00:00.000Z'),
      });
    const methodWithoutEstimateDate =
      createPortfolioAccountTaxCalculationMethod(estimate);

    expect(methodBeforeRuleEffectiveDate.ruleIsEffectiveOnEstimateDate).toBe(
      false,
    );
    expect(methodBeforeRuleEffectiveDate.estimatedAt).toEqual(
      new Date('2025-12-31T00:00:00.000Z'),
    );
    expect(methodWithoutEstimateDate.ruleIsEffectiveOnEstimateDate).toBeNull();
    expect(methodWithoutEstimateDate.estimatedAt).toBeNull();
  });

  it('keeps PEL and CEL out of non-estimable portfolio summary buckets', () => {
    const pelEstimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pel,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      positions: [],
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });
    const celEstimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.cel,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2018-01-01T00:00:00.000Z'),
      positions: [],
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(calculatePortfolioTaxEstimate([pelEstimate, celEstimate])).toEqual({
      accountEstimates: expect.any(Array),
      estimatedAfterTaxValueForEstimableAccountsCents: 230000,
      grossTotalValueCents: 240000,
      grossValueForNotEstimableAccountsCents: 0,
      hasPartialOrNonEstimableAccounts: false,
    });
  });

  it('keeps PEE and capital PERCO out of non-estimable portfolio summary buckets', () => {
    const peeEstimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });
    const percoEstimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.perco,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(calculatePortfolioTaxEstimate([peeEstimate, percoEstimate])).toEqual(
      {
        accountEstimates: expect.any(Array),
        estimatedAfterTaxValueForEstimableAccountsCents: 233120,
        grossTotalValueCents: 240000,
        grossValueForNotEstimableAccountsCents: 0,
        hasPartialOrNonEstimableAccounts: false,
      },
    );
  });

  it('keeps PER capital estimates out of non-estimable portfolio summary buckets', () => {
    const perEstimate = calculatePortfolioAccountTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      grossValue: '1200.00',
      openedAt: new Date('2015-01-01T00:00:00.000Z'),
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
      positions: [],
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      transactions: [
        createTransaction({
          amount: '1000.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        }),
      ],
      valuationSnapshots: [],
    });

    expect(calculatePortfolioTaxEstimate([perEstimate])).toEqual({
      accountEstimates: expect.any(Array),
      estimatedAfterTaxValueForEstimableAccountsCents: 113720,
      grossTotalValueCents: 120000,
      grossValueForNotEstimableAccountsCents: 0,
      hasPartialOrNonEstimableAccounts: true,
    });
  });

  it.each([
    ['PEA', PORTFOLIO_ACCOUNT_KINDS.pea],
    ['PEA-PME', PORTFOLIO_ACCOUNT_KINDS.peaPme],
  ])(
    'estimates %s unrealized gain tax from the displayed latent gain',
    (_label, accountKind) => {
      expect(
        calculatePortfolioUnrealizedGainTaxEstimate({
          accountKind,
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
    },
  );

  it.each([
    ['PEA', PORTFOLIO_ACCOUNT_KINDS.pea],
    ['PEA-PME', PORTFOLIO_ACCOUNT_KINDS.peaPme],
  ])(
    'estimates %s unrealized gain with PFU before five years',
    (_label, accountKind) => {
      expect(
        calculatePortfolioUnrealizedGainTaxEstimate({
          accountKind,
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
    },
  );

  it('applies assurance-vie allowance to displayed unrealized gain after eight years', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        estimatedAt: estimateDate,
        openedAt: new Date('2018-05-10T00:00:00.000Z'),
        taxProfile: singleTaxProfile,
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '6000.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 477900,
      estimatedTaxCents: 122100,
      grossGainCents: 600000,
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
      status: 'partial',
    });
  });

  it('deducts paid social contributions from displayed assurance-vie unrealized gain tax', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        estimatedAt: estimateDate,
        openedAt: new Date('2016-01-01T00:00:00.000Z'),
        taxLots: [
          createTaxLot({
            amount: '6000.00',
            kind: 'LIFE_INSURANCE_POST_2017_PREMIUM',
            productType: 'UNIT_LINKED',
            taxRegime: 'LIFE_INSURANCE_POST_2017',
          }),
          createTaxLot({
            amount: '100.00',
            kind: 'LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID',
            productType: 'EURO_FUND',
            socialContributionsPaidAmount: '100.00',
            taxRegime: 'SOCIAL_CONTRIBUTIONS_ONLY',
          }),
          createTaxLot({
            amount: '11900.00',
            kind: 'LIFE_INSURANCE_PRODUCT',
            productType: 'UNIT_LINKED',
            taxableProductAmount: '11900.00',
            taxRegime: 'LIFE_INSURANCE_POST_2017',
          }),
        ],
        taxProfile: coupleTaxProfile,
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '11900.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 948410,
      estimatedTaxCents: 241590,
      status: 'estimated',
    });
  });

  it('keeps assurance-vie displayed unrealized gain unchanged across household statuses when the gain is below both allowances', () => {
    const singleEstimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      openedAt: new Date('2018-05-10T00:00:00.000Z'),
      taxProfile: singleTaxProfile,
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '800.00' }),
    });
    const coupleEstimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      openedAt: new Date('2018-05-10T00:00:00.000Z'),
      taxProfile: coupleTaxProfile,
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '800.00' }),
    });

    expect(singleEstimate).toMatchObject({
      afterTaxGainCents: 65120,
      estimatedTaxCents: 14880,
      grossGainCents: 80000,
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
      status: 'partial',
    });
    expect(coupleEstimate).toMatchObject({
      afterTaxGainCents: 65120,
      estimatedTaxCents: 14880,
      grossGainCents: 80000,
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
      status: 'partial',
    });
  });

  it('uses the couple allowance for displayed assurance-vie unrealized gain after eight years when the gain exceeds both allowances', () => {
    const singleEstimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      openedAt: new Date('2018-05-10T00:00:00.000Z'),
      taxProfile: singleTaxProfile,
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '10000.00' }),
    });
    const coupleEstimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      estimatedAt: estimateDate,
      openedAt: new Date('2018-05-10T00:00:00.000Z'),
      taxProfile: coupleTaxProfile,
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '10000.00' }),
    });

    expect(singleEstimate).toMatchObject({
      afterTaxGainCents: 773500,
      estimatedTaxCents: 226500,
      grossGainCents: 1000000,
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
      status: 'partial',
    });
    expect(coupleEstimate).toMatchObject({
      afterTaxGainCents: 808000,
      estimatedTaxCents: 192000,
      grossGainCents: 1000000,
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
      status: 'partial',
    });
  });

  it('uses the pre-eight-year assurance-vie rule for displayed unrealized gain before maturity', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        estimatedAt: estimateDate,
        openedAt: new Date('2018-05-11T00:00:00.000Z'),
        taxProfile: singleTaxProfile,
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 34300,
      estimatedTaxCents: 15700,
      grossGainCents: 50000,
      ruleId: 'ASSURANCE_VIE_DEFAULT_2026_PRE_8_YEARS',
      status: 'partial',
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

  it('applies profile capital loss carryforward to displayed CTO unrealized gains', () => {
    const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      estimatedAt: estimateDate,
      openedAt: new Date('2021-01-01T00:00:00.000Z'),
      taxProfile: {
        ...singleTaxProfile,
        capitalLossCarryforwardCents: 30000,
        capitalLossCarryforwardTaxYear: 2025,
      },
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
    });

    expect(estimate).toMatchObject({
      afterTaxGainCents: 43720,
      estimatedTaxCents: 6280,
      grossGainCents: 50000,
      status: 'partial',
    });
    expect(estimate.warnings.join(' ')).toContain(
      'Moins-values mobilières reportables retenues : 300.00 € imputés 2025.',
    );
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

  it('does not estimate CTO unrealized gain tax when explicit fiscal history is incomplete', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-01-01T00:00:00.000Z'),
        taxLots: [
          createTaxLot({
            amount: '0.00',
            costBasisAmount: null,
            kind: 'TRANSFER_IN',
            quantity: '10',
          }),
        ],
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: null,
      estimatedTaxCents: null,
      missingInputs: ['missing_fiscal_history_cost_basis'],
      ruleId: 'PFU_2026_CAPITAL_INCOME',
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

  it('keeps crypto unrealized gain input-complete after complete disposals', () => {
    const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      estimatedAt: estimateDate,
      openedAt: new Date('2021-01-01T00:00:00.000Z'),
      taxLots: [
        createTaxLot({
          amount: '1000.00',
          costBasisAmount: '1000.00',
          kind: 'CRYPTO_ACQUISITION',
          productType: 'CRYPTO_ASSET',
        }),
        createTaxLot({
          amount: '300.00',
          feeAmount: '5.00',
          kind: 'CRYPTO_DISPOSAL',
          metadata: {
            cryptoDisposal: {
              globalAcquisitionCostAmount: '600.00',
              globalPortfolioValueBeforeDisposalAmount: '1000.00',
            },
          },
          productType: 'CRYPTO_ASSET',
        }),
      ],
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
    });

    expect(estimate).toMatchObject({
      missingInputs: [],
      status: 'partial',
    });
  });

  it('estimates PEL and CEL unrealized gain tax from their opening-date regimes', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pel,
        estimatedAt: estimateDate,
        openedAt: new Date('2015-05-11T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 40700,
      estimatedTaxCents: 9300,
      grossGainCents: 50000,
      ruleId: 'HOUSING_SAVINGS_IR_EXEMPT_2026',
      status: 'estimated',
    });
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.cel,
        estimatedAt: estimateDate,
        openedAt: new Date('2018-01-01T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 34300,
      estimatedTaxCents: 15700,
      grossGainCents: 50000,
      ruleId: 'HOUSING_SAVINGS_TAXABLE_2026',
      status: 'estimated',
    });
  });

  it('marks PER unrealized gain tax as not estimable', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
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

  it.each([
    PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
    PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
    PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
  ])(
    'estimates PER capital unrealized gain tax partially for %s contributions',
    (perContributionDeductibility) => {
      const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-01-01T00:00:00.000Z'),
        perContributionDeductibility,
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      });

      expect(estimate).toMatchObject({
        afterTaxGainCents: 34300,
        estimatedTaxCents: 15700,
        grossGainCents: 50000,
        missingInputs: [],
        ruleId: 'PER_CAPITAL_GAIN_2026',
        status: 'partial',
      });
      expect(estimate.warnings.join(' ')).toContain(
        'gains mesurables du PER sont taxés séparément',
      );
    },
  );

  it('keeps PER annuity unrealized gain tax not estimable even when fiscal assumptions are set', () => {
    const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      openedAt: new Date('2021-01-01T00:00:00.000Z'),
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
      perAnnuityStartAge: 64,
      perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
      taxProfile: tmi30TaxProfile,
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
    });

    expect(estimate).toMatchObject({
      afterTaxGainCents: null,
      estimatedTaxCents: null,
      grossGainCents: 50000,
      missingInputs: [],
      status: 'not_estimable',
    });
    expect(estimate.warnings.join(' ')).toContain(
      'sortie en rente PER nécessite les paramètres réels de rente viagère',
    );
  });

  it('requires a PEE exit mode before estimating unrealized gain tax', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-01-01T00:00:00.000Z'),
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: null,
      estimatedTaxCents: null,
      grossGainCents: 50000,
      missingInputs: ['missing_exit_mode'],
      notEstimableReason: 'requires_tax_profile',
      status: 'not_estimable',
    });
  });

  it.each([
    PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
    PORTFOLIO_TAX_EXIT_MODES.earlyRelease,
  ])('estimates PEE unrealized gain tax for %s', (taxExitMode) => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-01-01T00:00:00.000Z'),
        taxExitMode,
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 41400,
      estimatedTaxCents: 8600,
      grossGainCents: 50000,
      ruleId: 'EMPLOYEE_SAVINGS_CAPITAL_GAIN_2026',
      status: 'estimated',
    });
  });

  it('marks PEE unrealized gain tax partial when availability dates are missing', () => {
    const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
      estimatedAt: estimateDate,
      openedAt: new Date('2021-01-01T00:00:00.000Z'),
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
      taxLots: [
        createTaxLot({
          amount: '1000.00',
          availableAt: null,
          kind: 'EMPLOYEE_SAVINGS_PAYMENT',
          productType: 'EMPLOYEE_SAVINGS_UNIT',
          taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
        }),
      ],
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
    });

    expect(estimate).toMatchObject({
      missingInputs: ['missing_employee_savings_availability'],
      status: 'partial',
    });
    expect(estimate.warnings.join(' ')).toContain('date de disponibilité');
  });

  it.each([
    PORTFOLIO_TAX_EXIT_MODES.capital,
    PORTFOLIO_TAX_EXIT_MODES.earlyRelease,
  ])('estimates PERCO unrealized gain tax for %s', (taxExitMode) => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.perco,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-01-01T00:00:00.000Z'),
        taxExitMode,
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: 41400,
      estimatedTaxCents: 8600,
      grossGainCents: 50000,
      ruleId: 'EMPLOYEE_SAVINGS_CAPITAL_GAIN_2026',
      status: 'estimated',
    });
  });

  it('keeps PERCO annuity unrealized gain tax not estimable', () => {
    expect(
      calculatePortfolioUnrealizedGainTaxEstimate({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.perco,
        estimatedAt: estimateDate,
        openedAt: new Date('2021-01-01T00:00:00.000Z'),
        taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
        unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
      }),
    ).toMatchObject({
      afterTaxGainCents: null,
      estimatedTaxCents: null,
      grossGainCents: 50000,
      missingInputs: [],
      notEstimableReason: 'unsupported_tax_case',
      ruleLabel: 'Sortie en rente non estimée',
      status: 'not_estimable',
    });
  });

  it('keeps PEE and capital PERCO out of non-estimable unrealized gain summary buckets', () => {
    const peeEstimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
      estimatedAt: estimateDate,
      openedAt: new Date('2021-01-01T00:00:00.000Z'),
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
    });
    const percoEstimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.perco,
      estimatedAt: estimateDate,
      openedAt: new Date('2021-01-01T00:00:00.000Z'),
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
    });

    expect(
      calculatePortfolioUnrealizedGainTaxEstimateSummary([
        peeEstimate,
        percoEstimate,
      ]),
    ).toEqual({
      accountEstimates: expect.any(Array),
      afterTaxGainForEstimableAccountsCents: 82800,
      grossGainForNotEstimableAccountsCents: 0,
      grossGainTotalCents: 100000,
      hasPartialOrNonEstimableAccounts: false,
    });
  });

  it('keeps PER capital unrealized gain out of non-estimable summary buckets', () => {
    const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      estimatedAt: estimateDate,
      openedAt: new Date('2021-01-01T00:00:00.000Z'),
      perContributionDeductibility:
        PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted,
      taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
      unrealizedGainLoss: createUnrealizedGainLoss({ amount: '500.00' }),
    });

    expect(
      calculatePortfolioUnrealizedGainTaxEstimateSummary([estimate]),
    ).toEqual({
      accountEstimates: expect.any(Array),
      afterTaxGainForEstimableAccountsCents: 34300,
      grossGainForNotEstimableAccountsCents: 0,
      grossGainTotalCents: 50000,
      hasPartialOrNonEstimableAccounts: true,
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
          missingInputs: [],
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
          missingInputs: ['missing_cost_basis'],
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

function createTaxLot(
  overrides: Partial<PortfolioTaxLotSummary> = {},
): PortfolioTaxLotSummary {
  return {
    acquiredAt: new Date('2026-01-01T00:00:00.000Z'),
    amount: null,
    availableAt: null,
    costBasisAmount: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    disposedAt: null,
    feeAmount: null,
    id: 'tax-lot-1',
    kind: 'SECURITY_ACQUISITION',
    notes: null,
    portfolioAccountId: 'account-1',
    portfolioPositionId: 'position-1',
    productType: 'SECURITY',
    quantity: null,
    socialContributionsPaidAmount: null,
    sourceImportRowId: null,
    sourceTransactionId: null,
    taxableProductAmount: null,
    taxRegime: 'CAPITAL_GAINS',
    unitPrice: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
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
