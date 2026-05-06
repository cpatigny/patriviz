import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import type { PortfolioWealthValuationTimelinePoint } from '@/lib/types/portfolio';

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

    fireEvent.click(screen.getByRole('button', { name: 'Masquer Compte 5' }));
    fireEvent.click(screen.getByRole('button', { name: /Comptes affichés/i }));
    fireEvent.click(screen.getByText('Compte 6'));

    expect(screen.getAllByText('Compte 6').length).toBeGreaterThan(0);
  });
});

function mockResizeObserver() {
  class TestResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  global.ResizeObserver = TestResizeObserver;
}

const largeWealthTimelineFixture: PortfolioWealthValuationTimelinePoint[] = [
  {
    accounts: Array.from({ length: 6 }, (_, index) => ({
      accountId: `account-${index + 1}`,
      accountName: `Compte ${index + 1}`,
      cashBalance: '0.00',
      positionValueTotal: String((6 - index) * 1000),
      totalValue: String((6 - index) * 1000),
    })),
    totalValue: '21000.00',
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  },
  {
    accounts: Array.from({ length: 6 }, (_, index) => ({
      accountId: `account-${index + 1}`,
      accountName: `Compte ${index + 1}`,
      cashBalance: '0.00',
      positionValueTotal: String((6 - index) * 950),
      totalValue: String((6 - index) * 950),
    })),
    totalValue: '19950.00',
    valuedAt: new Date('2026-04-02T00:00:00.000Z'),
  },
];
