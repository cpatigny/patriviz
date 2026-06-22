import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import type * as ReactModule from 'react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';

jest.mock('./account-detail-tabs', () => {
  const React = jest.requireActual<typeof ReactModule>('react');

  return {
    AccountDetailTabs: ({ initialTab }: { initialTab: string }) => {
      const [pending, setPending] = React.useState(false);

      return (
        <section
          data-initial-tab={initialTab}
          data-pending={pending ? 'true' : 'false'}
          data-testid="account-detail-tabs"
        >
          <button type="button" onClick={() => setPending(true)}>
            Marquer en chargement
          </button>
        </section>
      );
    },
  };
});
jest.mock('./account-onboarding-card', () => ({
  AccountOnboardingCard: () => <section data-testid="account-onboarding" />,
}));
jest.mock('./positions-section', () => ({
  PositionsSection: () => <section>Supports</section>,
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
        hasFundingTransaction={false}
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
        hasFundingTransaction={false}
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

  it('remounts account tabs when browser history changes the selected tab', async () => {
    const { AccountDetailContent } = await import('./account-detail-content');
    const { rerender } = render(
      <AccountDetailContent
        accountId="account-1"
        accountKind="PEA"
        accountOpenedAt="2026-01-01"
        currency="EUR"
        hasFundingTransaction={false}
        hasAnyTransactions={false}
        hasAnyValuationSnapshots
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
        latestPositionValuations={[]}
        positionMetrics={[]}
        positions={[]}
        readOnly={false}
        showOnboarding={false}
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Marquer en chargement' }),
    );

    expect(screen.getByTestId('account-detail-tabs')).toHaveAttribute(
      'data-pending',
      'true',
    );

    rerender(
      <AccountDetailContent
        accountId="account-1"
        accountKind="PEA"
        accountOpenedAt="2026-01-01"
        currency="EUR"
        hasFundingTransaction={false}
        hasAnyTransactions={false}
        hasAnyValuationSnapshots
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.valuations}
        latestPositionValuations={[]}
        positionMetrics={[]}
        positions={[]}
        readOnly={false}
        showOnboarding={false}
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    expect(screen.getByTestId('account-detail-tabs')).toHaveAttribute(
      'data-initial-tab',
      ACCOUNT_DETAIL_TAB_VALUES.valuations,
    );
    expect(screen.getByTestId('account-detail-tabs')).toHaveAttribute(
      'data-pending',
      'false',
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Marquer en chargement' }),
    );

    rerender(
      <AccountDetailContent
        accountId="account-1"
        accountKind="PEA"
        accountOpenedAt="2026-01-01"
        currency="EUR"
        hasFundingTransaction={false}
        hasAnyTransactions={false}
        hasAnyValuationSnapshots
        initialTab={ACCOUNT_DETAIL_TAB_VALUES.positions}
        latestPositionValuations={[]}
        positionMetrics={[]}
        positions={[]}
        readOnly={false}
        showOnboarding={false}
        transactionKindOptions={[]}
        valuationCoverageByDate={undefined}
        valuationPositionOptions={[]}
      />,
    );

    expect(screen.getByTestId('account-detail-tabs')).toHaveAttribute(
      'data-initial-tab',
      ACCOUNT_DETAIL_TAB_VALUES.positions,
    );
    expect(screen.getByTestId('account-detail-tabs')).toHaveAttribute(
      'data-pending',
      'false',
    );
  });
});
