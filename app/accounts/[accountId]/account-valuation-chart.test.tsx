import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import type { PortfolioAccountValuationTimelinePoint } from '@/lib/types/portfolio';

import { AccountValuationChart } from './account-valuation-chart';

describe('AccountValuationChart', () => {
  it('shows an empty chart state without valuation timeline points', () => {
    render(<AccountValuationChart currency="EUR" timeline={[]} />);

    expect(screen.getByText('Aucune donnée à afficher')).toBeInTheDocument();
    expect(
      screen.getByText(/Le graphique apparaîtra dès qu’un premier point/i),
    ).toBeInTheDocument();
  });

  it('warns when at least one valuation point is incomplete', () => {
    mockResizeObserver();

    render(
      <AccountValuationChart
        currency="EUR"
        timeline={incompleteAccountTimelineFixture}
      />,
    );

    expect(screen.getByText('Valorisations partielles')).toBeInTheDocument();
    expect(screen.getByText('1/2 positions valorisées')).toBeInTheDocument();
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

const incompleteAccountTimelineFixture: PortfolioAccountValuationTimelinePoint[] =
  [
    {
      cashBalance: '100.00',
      positionValueTotal: '500.00',
      positions: [
        {
          portfolioPositionId: 'position-world',
          positionLabel: 'Amundi MSCI World',
          positionSymbol: 'CW8',
          value: '500.00',
        },
      ],
      totalValue: '600.00',
      valuationCoverage: {
        isComplete: false,
        totalPositionsCount: 2,
        valuedPositionsCount: 1,
      },
      valuedAt: new Date('2026-05-02T00:00:00.000Z'),
    },
  ];
