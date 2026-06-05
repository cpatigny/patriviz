import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioWealthValuationTimelinePoint } from '@/lib/types/portfolio';
import { mockResizeObserver } from '@/tests/support/dom';

import { WealthEvolutionChart } from './wealth-evolution-chart';

describe('WealthEvolutionChart', () => {
  it('renders an empty state without wealth timeline points', () => {
    render(<WealthEvolutionChart currency="EUR" timeline={[]} />);

    expect(
      screen.getByText('Votre graphique apparaîtra ici'),
    ).toBeInTheDocument();
    expect(screen.getByText('Voir les comptes')).toBeInTheDocument();
  });

  it('defaults to five account lines and lets users choose another account', () => {
    mockResizeObserver();

    render(
      <WealthEvolutionChart
        currency="EUR"
        timeline={largeWealthTimelineFixture}
      />,
    );

    expect(screen.getAllByText('Compte 1').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Compte 5').length).toBeGreaterThan(0);
    expect(screen.queryByText('Compte 6')).not.toBeInTheDocument();
    expect(
      screen.getByText('Patrimoine total').closest('[data-slot="card"]'),
    ).toHaveClass('min-w-0', 'overflow-hidden');
    expect(
      screen.getByRole('group', { name: 'Période du graphique patrimoine' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Masquer Compte 5' }));
    fireEvent.click(screen.getByRole('button', { name: /Comptes affichés/i }));
    fireEvent.click(screen.getByText('Compte 6'));

    expect(screen.getAllByText('Compte 6').length).toBeGreaterThan(0);
  });
});

const largeWealthTimelineFixture: PortfolioWealthValuationTimelinePoint[] = [
  {
    accounts: Array.from({ length: 6 }, (_, index) => ({
      accountId: `account-${index + 1}`,
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      accountName: `Compte ${index + 1}`,
      balanceValueTotal: '0.00',
      cashBalance: '0.00',
      positionValueTotal: String((6 - index) * 1000),
      supportValueTotal: '0.00',
      totalValue: String((6 - index) * 1000),
      valuationFamily: 'POSITION',
    })),
    totalValue: '21000.00',
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  },
  {
    accounts: Array.from({ length: 6 }, (_, index) => ({
      accountId: `account-${index + 1}`,
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      accountName: `Compte ${index + 1}`,
      balanceValueTotal: '0.00',
      cashBalance: '0.00',
      positionValueTotal: String((6 - index) * 950),
      supportValueTotal: '0.00',
      totalValue: String((6 - index) * 950),
      valuationFamily: 'POSITION',
    })),
    totalValue: '19950.00',
    valuedAt: new Date('2026-04-02T00:00:00.000Z'),
  },
];
