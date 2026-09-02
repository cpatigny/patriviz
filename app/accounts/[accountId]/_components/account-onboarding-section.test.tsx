import { describe, expect, it, jest } from '@jest/globals';
import { render } from '@testing-library/react';
import type React from 'react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountDetail,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

const mockAccountOnboardingCard = jest.fn<(props: unknown) => React.ReactNode>(
  () => <section>Démarrage du compte</section>,
);

jest.mock('./account-onboarding-card', () => ({
  AccountOnboardingCard: (props: unknown) => mockAccountOnboardingCard(props),
}));

jest.mock('../_services/account-detail-server-data', () => ({
  loadAccountOnboardingServerData: jest.fn(),
}));

describe('AccountOnboardingSection', () => {
  it('renders priority onboarding with account setup state', async () => {
    const { AccountOnboardingSection } =
      await import('./account-onboarding-section');

    render(
      await AccountOnboardingSection({
        account: createAccount(),
        accountDetailDataLoaders: createAccountDetailDataLoaders(),
        accountOnboardingDataPromise: createOnboardingData(),
        billingUsagePromise: Promise.resolve({
          entitlements: {
            accessPlan: 'PRO',
            portfolioImportsIncluded: false,
            positionLimit: 0,
            transactionLimit: 0,
            valuationLimit: 0,
          },
          usage: {
            portfolioPositionCount: 0,
            portfolioTransactionCount: 0,
            valuationCount: 0,
          },
        }) as never,
      }),
    );

    expect(mockAccountOnboardingCard).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: 'account-1',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        accountOpenedAt: '2021-04-12',
        canUsePortfolioImports: false,
        currentPlan: 'PRO',
        hasAnyValuationSnapshots: false,
        positionLimitReached: true,
        positions: [],
        readOnly: false,
        transactionLimitReached: true,
        valuationLimitReached: true,
      }),
    );
  });

  it('passes funding transaction state from server transactions', async () => {
    const { AccountOnboardingSection } =
      await import('./account-onboarding-section');

    render(
      await AccountOnboardingSection({
        account: createAccount(),
        accountDetailDataLoaders: createAccountDetailDataLoaders({
          transactions: [createCashDepositTransaction()],
        }),
        accountOnboardingDataPromise: createOnboardingData({
          hasFundingTransaction: true,
        }),
      }),
    );

    expect(mockAccountOnboardingCard).toHaveBeenCalledWith(
      expect.objectContaining({
        hasFundingTransaction: true,
      }),
    );
  });

  it('passes term deposit principal amount to onboarding actions', async () => {
    const { AccountOnboardingSection } =
      await import('./account-onboarding-section');

    render(
      await AccountOnboardingSection({
        account: createAccount({
          kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
          termDepositContract: {
            annualGrossRateBps: 325,
            earlyWithdrawalTerms: null,
            interestPaymentDetails: null,
            interestPaymentFrequency: 'AT_MATURITY',
            maturityDate: new Date('2028-01-15T00:00:00.000Z'),
            principalAmount: '10000.00',
          },
        }),
        accountDetailDataLoaders: createAccountDetailDataLoaders(),
        accountOnboardingDataPromise: createOnboardingData(),
      }),
    );

    expect(mockAccountOnboardingCard).toHaveBeenCalledWith(
      expect.objectContaining({
        hasTermDepositContract: true,
        termDepositPrincipalAmount: '10000.00',
      }),
    );
  });

  it('passes opening position values for valuation reuse', async () => {
    const { AccountOnboardingSection } =
      await import('./account-onboarding-section');

    render(
      await AccountOnboardingSection({
        account: createAccount(),
        accountDetailDataLoaders: createAccountDetailDataLoaders({
          positionShells: [createPositionShell()],
          transactions: [createOpeningPositionTransaction()],
        }),
        accountOnboardingDataPromise: createOnboardingData({
          initialValuationValuesByPositionId: {
            'position-1': '1024.60',
          },
          positions: [
            {
              ...createPositionShell(),
              hasHoldingHistory: true,
              hasLinkedHistory: true,
              holdingMetric: 'QUANTITY',
              holdingValue: '2.00000000',
            },
          ],
        }),
      }),
    );

    expect(mockAccountOnboardingCard).toHaveBeenCalledWith(
      expect.objectContaining({
        initialValuationValuesByPositionId: {
          'position-1': '1024.60',
        },
      }),
    );
  });
});

function createAccount(
  overrides: Partial<PortfolioAccountDetail> = {},
): PortfolioAccountDetail {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: null,
    isArchived: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    name: 'PEA principal',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perAnnuityStartAge: null,
    perAnnuityType: null,
    perContributionDeductibility: null,
    perDeductedContributionShareBps: null,
    taxExitMode: null,
    termDepositContract: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createAccountDetailDataLoaders({
  positionShells = [],
  transactions = [],
  valuationSnapshots = [],
}: {
  positionShells?: PortfolioPositionSummary[];
  transactions?: PortfolioTransactionSummary[];
  valuationSnapshots?: PortfolioValuationSnapshotSummary[];
} = {}) {
  return {
    positionShells: () => Promise.resolve(positionShells),
    transactions: () => Promise.resolve(transactions),
    valuationHistoryPresence: () =>
      Promise.resolve({
        hasAnyValuationSnapshots: valuationSnapshots.length > 0,
      }),
    valuationSnapshots: () => Promise.resolve(valuationSnapshots),
  } as never;
}

function createOnboardingData(
  overrides: Partial<{
    hasAnyValuationSnapshots: boolean;
    hasFundingTransaction: boolean;
    initialValuationValuesByPositionId: Record<string, string>;
    positions: unknown[];
  }> = {},
) {
  return Promise.resolve({
    hasAnyValuationSnapshots: false,
    hasFundingTransaction: false,
    initialValuationValuesByPositionId: {},
    positions: [],
    ...overrides,
  }) as never;
}

function createCashDepositTransaction(): PortfolioTransactionSummary {
  return {
    amount: '1000',
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: null,
    createdAt: new Date('2026-01-02T00:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2026-01-02T00:00:00.000Z'),
    feeAmount: null,
    id: 'transaction-1',
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    portfolioPositionId: null,
    quantity: null,
    unitPrice: null,
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };
}

function createOpeningPositionTransaction(): PortfolioTransactionSummary {
  return {
    amount: '1024.60',
    assetIsin: null,
    assetLabel: 'ETF World',
    assetSymbol: null,
    assetType: 'ETF',
    createdAt: new Date('2026-01-02T00:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2026-01-02T00:00:00.000Z'),
    feeAmount: null,
    id: 'transaction-2',
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: 'position-1',
    quantity: '2.00000000',
    unitPrice: null,
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };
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
