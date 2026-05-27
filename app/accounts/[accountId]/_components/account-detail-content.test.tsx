import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';

jest.mock('./account-detail-tabs', () => ({
  AccountDetailTabs: () => <section data-testid="account-detail-tabs" />,
}));
jest.mock('./account-onboarding-card', () => ({
  AccountOnboardingCard: () => <section data-testid="account-onboarding" />,
}));
jest.mock('./positions-section', () => ({
  PositionsSection: () => <section>Positions</section>,
}));
jest.mock('./transactions-section', () => ({
  TransactionsSection: () => <section>Opérations</section>,
}));
jest.mock('./valuations-section', () => ({
  ValuationHistorySection: () => <section>Valorisations</section>,
}));

describe('AccountDetailContent', () => {
  it('renders account management tabs without loading analysis charts', async () => {
    const { AccountDetailContent } = await import('./account-detail-content');

    render(
      <AccountDetailContent
        accountId="account-1"
        accountKind="PEA"
        accountOpenedAt="2026-01-01"
        currency="EUR"
        hasAnyTransactions={false}
        hasAnyValuationSnapshots
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
        latestPositionValuations={[]}
        positionMetrics={[]}
        positions={[
          {
            assetType: 'ETF',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingMetric: 'QUANTITY',
            holdingValue: '0.00000000',
            id: 'position-1',
            isin: null,
            label: 'Amundi MSCI World',
            symbol: 'CW8',
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
        ]}
        readOnly={false}
        showOnboarding={false}
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    expect(screen.getByTestId('account-detail-tabs')).toBeVisible();
    expect(
      screen.queryByRole('heading', { name: 'Analyse du compte' }),
    ).not.toBeInTheDocument();
  });

  it('can still show onboarding before tabs for empty accounts', async () => {
    const { AccountDetailContent } = await import('./account-detail-content');

    render(
      <AccountDetailContent
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        accountOpenedAt="2026-01-01"
        currency="EUR"
        hasAnyTransactions={false}
        hasAnyValuationSnapshots={false}
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
        latestPositionValuations={[]}
        positionMetrics={[]}
        positions={[]}
        readOnly={false}
        showOnboarding
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    const onboarding = screen.getByTestId('account-onboarding');
    const tabs = screen.getByTestId('account-detail-tabs');

    expect(
      onboarding.compareDocumentPosition(tabs) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
