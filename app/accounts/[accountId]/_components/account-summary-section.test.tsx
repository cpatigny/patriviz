import { render, screen } from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountDetail,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

jest.mock('../_services/account-detail-server-data', () => ({
  loadAccountSummaryServerData: jest.fn(),
}));

import { AccountSummarySection } from './account-summary-section';

describe('AccountSummarySection', () => {
  it('keeps term-deposit contract facts beside one financial valuation', async () => {
    render(
      await AccountSummarySection({
        account: {
          currency: 'EUR',
          id: 'term-deposit-1',
          institution: 'Banque',
          isArchived: false,
          kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
          name: 'Compte à terme 2028',
          openedAt: new Date('2021-04-12T00:00:00.000Z'),
          termDepositContract: {
            annualGrossRateBps: 275,
            earlyWithdrawalTerms: null,
            interestPaymentDetails: null,
            interestPaymentFrequency: 'AT_MATURITY',
            maturityDate: new Date('2028-06-30T00:00:00.000Z'),
            principalAmount: '10000.00',
          },
        } as PortfolioAccountDetail,
        accountDetailDataLoaders: {
          positionShells: () => Promise.resolve([]),
          transactions: () => Promise.resolve([]),
          valuationHistoryPresence: () =>
            Promise.resolve({
              hasAnyValuationSnapshots: false,
            }),
          valuationSnapshots: () => Promise.resolve([]),
        } as never,
        accountOnboardingDataPromise: createAccountOnboardingData(false),
        accountSummaryDataPromise: Promise.resolve({
          accountCashBalance: '0.00',
          accountUnrealizedGainLoss: null,
          accountUnrealizedGainTaxEstimate: null,
          estimatedAt: new Date('2026-05-10T00:00:00.000Z'),
          hasTaxLots: false,
          latestAccountValuation: {
            cashBalance: '0.00',
            positionValueTotal: '0.00',
            positions: [],
            totalValue: '10250.00',
            valuationCoverage: {
              isComplete: true,
              totalPositionsCount: 1,
              valuedPositionsCount: 1,
            },
            valuedAt: new Date('2026-05-02T00:00:00.000Z'),
          },
        }) as never,
        profile: {} as never,
      }),
    );

    expect(screen.getAllByText('10 250,00 €')).toHaveLength(1);
    expect(screen.getByText('Capital placé')).toBeVisible();
    expect(screen.getByText('10 000,00 €')).toBeVisible();
    expect(screen.getByText('2,75 %')).toBeVisible();
    expect(screen.getByText('30/06/2028')).toBeVisible();
    expect(screen.getByText('À l’échéance')).toBeVisible();
    expect(screen.queryByText('Valeur suivie')).not.toBeInTheDocument();
  });

  it('suppresses a warning-eligible negative cash balance while the PEA is onboarding', async () => {
    render(
      await AccountSummarySection({
        account: createPeaAccount(),
        accountDetailDataLoaders: createAccountDetailDataLoaders({
          established: false,
        }),
        accountOnboardingDataPromise: createAccountOnboardingData(false),
        accountSummaryDataPromise: createNegativeCashSummaryData(),
        profile: {} as never,
      }),
    );

    expect(screen.queryByText('Liquidités négatives')).not.toBeInTheDocument();
  });

  it('shows a warning-eligible negative cash balance after PEA onboarding is complete', async () => {
    render(
      await AccountSummarySection({
        account: createPeaAccount(),
        accountDetailDataLoaders: createAccountDetailDataLoaders({
          established: true,
        }),
        accountOnboardingDataPromise: createAccountOnboardingData(true),
        accountSummaryDataPromise: createNegativeCashSummaryData(),
        profile: {} as never,
      }),
    );

    expect(screen.getByText('Liquidités négatives')).toBeVisible();
  });
});

function createPeaAccount(): PortfolioAccountDetail {
  return {
    currency: 'EUR',
    id: 'pea-1',
    institution: 'Banque',
    isArchived: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    name: 'PEA principal',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
  } as PortfolioAccountDetail;
}

function createAccountDetailDataLoaders({
  established,
}: {
  established: boolean;
}) {
  return {
    positionShells: () =>
      Promise.resolve(established ? [createPositionShell()] : []),
    transactions: () =>
      Promise.resolve(established ? [createOpeningPositionTransaction()] : []),
    valuationHistoryPresence: () =>
      Promise.resolve({
        hasAnyValuationSnapshots: established,
      }),
    valuationSnapshots: () => Promise.resolve([]),
  } as never;
}

function createNegativeCashSummaryData() {
  return Promise.resolve({
    accountCashBalance: '-100.00',
    accountUnrealizedGainLoss: null,
    accountUnrealizedGainTaxEstimate: null,
    estimatedAt: new Date('2026-05-10T00:00:00.000Z'),
    hasTaxLots: false,
    latestAccountValuation: {
      cashBalance: '-100.00',
      positionValueTotal: '1000.00',
      positions: [],
      totalValue: '900.00',
      valuationCoverage: {
        isComplete: true,
        totalPositionsCount: 1,
        valuedPositionsCount: 1,
      },
      valuedAt: new Date('2026-05-02T00:00:00.000Z'),
    },
  }) as never;
}

function createAccountOnboardingData(established: boolean) {
  return Promise.resolve({
    hasAnyValuationSnapshots: established,
    hasFundingTransaction: false,
    initialValuationValuesByPositionId: {},
    positions: established
      ? [
          {
            ...createPositionShell(),
            hasHoldingHistory: true,
            hasLinkedHistory: true,
            holdingMetric: 'QUANTITY',
            holdingValue: '1.00000000',
          },
        ]
      : [],
  }) as never;
}

function createPositionShell(): PortfolioPositionSummary {
  return {
    assetType: 'ETF',
    bondCouponRate: null,
    bondIssuer: null,
    bondMaturityDate: null,
    bondNominalValue: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    cryptoCustody: null,
    cryptoNetwork: null,
    fundProvider: null,
    fundShareClass: null,
    id: 'position-1',
    isin: null,
    isArchived: false,
    label: 'ETF World',
    scpiSharePrice: null,
    scpiWithdrawalPrice: null,
    symbol: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createOpeningPositionTransaction(): PortfolioTransactionSummary {
  return {
    amount: '1000.00',
    assetIsin: null,
    assetLabel: 'ETF World',
    assetSymbol: null,
    assetType: 'ETF',
    createdAt: new Date('2026-01-02T00:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2026-01-02T00:00:00.000Z'),
    feeAmount: null,
    id: 'transaction-1',
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: 'position-1',
    quantity: '1.00000000',
    unitPrice: null,
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };
}
