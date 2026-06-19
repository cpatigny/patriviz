import { describe, expect, it, jest } from '@jest/globals';
import { render } from '@testing-library/react';
import type React from 'react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountDetail,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

const mockAccountOnboardingCard = jest.fn<(props: unknown) => React.ReactNode>(
  () => <section>Démarrage du compte</section>,
);

jest.mock('./account-onboarding-card', () => ({
  AccountOnboardingCard: (props: unknown) => mockAccountOnboardingCard(props),
}));

describe('AccountOnboardingSection', () => {
  it('renders priority onboarding with account setup state', async () => {
    const { AccountOnboardingSection } =
      await import('./account-onboarding-section');

    render(
      await AccountOnboardingSection({
        account: createAccount(),
        accountDetailDataPromises: {
          accountHistoryQuery: {
            transactions: createHistoryQueryState(),
            valuations: createHistoryQueryState(),
          },
          latestPositionValuations: Promise.resolve([]),
          positionShells: Promise.resolve([]),
          taxLots: Promise.resolve([]),
          transactionHistoryPresence: Promise.resolve({
            hasAnyTransactions: false,
          }),
          transactionKindFilterSummaries: Promise.resolve([]),
          transactionPage: Promise.resolve({
            currentPage: 1,
            items: [],
            pageCount: 1,
            totalCount: 0,
          }),
          transactions: Promise.resolve([] as PortfolioTransactionSummary[]),
          valuationHistoryPresence: Promise.resolve({
            hasAnyValuationSnapshots: false,
          }),
          valuationPositionFilterSummaries: Promise.resolve([]),
          valuationSnapshotGroupPage: Promise.resolve({
            currentPage: 1,
            items: [],
            pageCount: 1,
            totalCount: 0,
          }),
          valuationSnapshots: Promise.resolve(
            [] as PortfolioValuationSnapshotSummary[],
          ),
        },
      }),
    );

    expect(mockAccountOnboardingCard).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: 'account-1',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        hasAnyValuationSnapshots: false,
        positions: [],
        readOnly: false,
      }),
    );
  });

  it('passes funding transaction state from server transactions', async () => {
    const { AccountOnboardingSection } =
      await import('./account-onboarding-section');

    render(
      await AccountOnboardingSection({
        account: createAccount(),
        accountDetailDataPromises: {
          accountHistoryQuery: {
            transactions: createHistoryQueryState(),
            valuations: createHistoryQueryState(),
          },
          latestPositionValuations: Promise.resolve([]),
          positionShells: Promise.resolve([]),
          taxLots: Promise.resolve([]),
          transactionHistoryPresence: Promise.resolve({
            hasAnyTransactions: true,
          }),
          transactionKindFilterSummaries: Promise.resolve([]),
          transactionPage: Promise.resolve({
            currentPage: 1,
            items: [],
            pageCount: 1,
            totalCount: 0,
          }),
          transactions: Promise.resolve([createCashDepositTransaction()]),
          valuationHistoryPresence: Promise.resolve({
            hasAnyValuationSnapshots: false,
          }),
          valuationPositionFilterSummaries: Promise.resolve([]),
          valuationSnapshotGroupPage: Promise.resolve({
            currentPage: 1,
            items: [],
            pageCount: 1,
            totalCount: 0,
          }),
          valuationSnapshots: Promise.resolve(
            [] as PortfolioValuationSnapshotSummary[],
          ),
        },
      }),
    );

    expect(mockAccountOnboardingCard).toHaveBeenCalledWith(
      expect.objectContaining({
        hasFundingTransaction: true,
      }),
    );
  });
});

function createAccount(): PortfolioAccountDetail {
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
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function createHistoryQueryState() {
  return {
    currentPage: 1,
    filters: {
      endDate: '',
      optionValue: 'all',
      query: '',
      startDate: '',
    },
  };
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
