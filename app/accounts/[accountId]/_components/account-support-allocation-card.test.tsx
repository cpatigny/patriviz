import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { mockResizeObserver } from '@/tests/support/dom';

import { AccountSupportAllocationCard } from './account-support-allocation-card';

describe('AccountSupportAllocationCard', () => {
  it('shows an accessible support allocation with values and percentages', () => {
    mockResizeObserver();
    render(
      <AccountSupportAllocationCard
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        point={{
          cashBalance: '250',
          positionValueTotal: '750',
          positions: [
            {
              portfolioPositionId: 'world',
              positionLabel: 'ETF Monde',
              positionSymbol: 'CW8',
              value: '750',
            },
          ],
          totalValue: '1000',
          valuationCoverage: {
            isComplete: true,
            totalPositionsCount: 1,
            valuedPositionsCount: 1,
          },
          valuedAt: new Date('2026-09-04T00:00:00.000Z'),
        }}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Répartition du compte' }),
    ).toBeVisible();
    expect(
      screen.getByRole('img', { name: 'Répartition des supports du compte' }),
    ).toBeVisible();
    expect(
      screen.getByRole('list', { name: 'Supports dans la répartition' }),
    ).toHaveTextContent('ETF Monde');
    expect(screen.getByText('75 %')).toBeVisible();
    expect(screen.getByText('Liquidités')).toBeVisible();
  });

  it('warns about partial valuations and negative cash', () => {
    mockResizeObserver();
    render(
      <AccountSupportAllocationCard
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        point={{
          cashBalance: '-50',
          positionValueTotal: '500',
          positions: [
            {
              portfolioPositionId: 'stock',
              positionLabel: 'Action',
              positionSymbol: null,
              value: '500',
            },
          ],
          totalValue: '450',
          valuationCoverage: {
            isComplete: false,
            totalPositionsCount: 2,
            valuedPositionsCount: 1,
          },
          valuedAt: new Date('2026-09-04T00:00:00.000Z'),
        }}
      />,
    );

    expect(screen.getByText(/Répartition partielle/)).toBeVisible();
    expect(
      screen.getByText(/liquidités négatives.*hors du graphique/i),
    ).toBeVisible();
  });
});
