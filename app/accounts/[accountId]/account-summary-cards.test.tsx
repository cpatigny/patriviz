import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountDetail,
  PortfolioAccountValuationTimelinePoint,
} from '@/lib/types/portfolio';

import { AccountSummaryCards } from './account-summary-cards';

describe('AccountSummaryCards', () => {
  it('uses balance wording for bank-savings accounts', () => {
    render(
      <AccountSummaryCards
        account={{
          ...accountFixture,
          kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
          name: 'Livret A',
        }}
        accountCashBalance="1200.00"
        latestAccountValuation={accountValuationFixture}
      />,
    );

    expect(screen.getByText('Solde calculé')).toBeInTheDocument();
    expect(screen.getByText('Dernier solde valorisé')).toBeInTheDocument();
    expect(screen.getByText('Solde saisi au 02/05/2026.')).toBeInTheDocument();
    expect(screen.queryByText('Liquidités')).not.toBeInTheDocument();
    expect(screen.queryByText(/en positions et/i)).not.toBeInTheDocument();
  });

  it('keeps position and cash wording for investment accounts', () => {
    render(
      <AccountSummaryCards
        account={accountFixture}
        accountCashBalance="200.00"
        latestAccountValuation={accountValuationFixture}
      />,
    );

    expect(screen.getByText('Liquidités')).toBeInTheDocument();
    expect(screen.getByText('Dernière valorisation')).toBeInTheDocument();
    expect(screen.getByText(/1 000,00 € en positions/i)).toBeInTheDocument();
  });
});

const accountFixture: PortfolioAccountDetail = {
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  currency: 'EUR',
  id: 'account-1',
  institution: 'Banque',
  isArchived: false,
  kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  name: 'PEA',
  openedAt: new Date('2021-04-12T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const accountValuationFixture: PortfolioAccountValuationTimelinePoint = {
  cashBalance: '200.00',
  positionValueTotal: '1000.00',
  positions: [],
  totalValue: '1200.00',
  valuationCoverage: {
    isComplete: true,
    totalPositionsCount: 1,
    valuedPositionsCount: 1,
  },
  valuedAt: new Date('2026-05-02T00:00:00.000Z'),
};
