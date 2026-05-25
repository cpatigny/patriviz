import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import {
  createPortfolioPositionSummary as createPosition,
  createPortfolioTaxLotSummary as createTaxLot,
  createPortfolioTransactionSummary as createTransaction,
  createPortfolioValuationSnapshotSummary as createSnapshot,
} from '@/tests/support/portfolio-builders';

import {
  calculateFrenchCryptoDisposalTaxableGain,
  calculatePortfolioAccountTaxEstimate,
  summarizeCryptoFiscalHistory,
} from './portfolio-tax-estimates';

const estimateDate = new Date('2026-05-10T00:00:00.000Z');

describe('portfolio crypto tax estimates', () => {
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
    // 1700 gross value minus 1020 fee-inclusive acquisition basis leaves a
    // 480 taxable gain after applying the crypto liquidation formula.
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
    // A 300 disposal from a 1500 portfolio allocates 200 of the original 1000
    // basis to the disposal, leaving 800 as the liquidation basis.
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
    // French crypto disposals tax proceeds minus their proportional share of
    // global acquisition cost: 499000 - (499000 / 1000000 * 600000).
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
});
