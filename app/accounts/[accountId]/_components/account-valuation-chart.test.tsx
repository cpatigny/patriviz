import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountValuationTimelinePoint } from '@/lib/types/portfolio';

import { AccountValuationChart } from './account-valuation-chart';

describe('AccountValuationChart', () => {
  it('shows an empty chart state without valuation timeline points', () => {
    render(
      <AccountValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        timeline={[]}
      />,
    );

    expect(screen.getByText('Aucune donnée à afficher')).toBeInTheDocument();
    expect(
      screen.getByText(/Le graphique apparaîtra dès qu’un premier point/i),
    ).toBeInTheDocument();
  });

  it('warns when at least one valuation point is incomplete', () => {
    mockResizeObserver();

    render(
      <AccountValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        timeline={incompleteAccountTimelineFixture}
      />,
    );

    expect(screen.getByText('Valorisations partielles')).toBeInTheDocument();
    expect(screen.getByText('1/2 positions valorisées')).toBeInTheDocument();
  });

  it('applies the selected date range to valuation coverage warnings', () => {
    mockResizeObserver();

    render(
      <AccountValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.brokerage}
        currency="EUR"
        timeline={mixedCoverageTimelineFixture}
      />,
    );

    expect(screen.getByText('Valorisations partielles')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '1M' }));

    expect(
      screen.queryByText('Valorisations partielles'),
    ).not.toBeInTheDocument();
  });

  it('uses balance-only copy for bank savings accounts', () => {
    mockResizeObserver();

    render(
      <AccountValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        currency="EUR"
        timeline={incompleteAccountTimelineFixture}
      />,
    );

    expect(screen.getByText('Évolution du solde')).toBeInTheDocument();
    expect(screen.getByText('Solde')).toBeInTheDocument();
    expect(screen.queryByText('Positions')).not.toBeInTheDocument();
    expect(screen.queryByText('Liquidités')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Valorisations partielles'),
    ).not.toBeInTheDocument();
  });

  it('uses support breakdown copy for amount-based wrappers', () => {
    mockResizeObserver();

    render(
      <AccountValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        currency="EUR"
        timeline={incompleteAccountTimelineFixture}
      />,
    );

    expect(screen.getByText('Évolution du plan')).toBeInTheDocument();
    expect(screen.getByText('1/2 supports valorisés')).toBeInTheDocument();
    expect(screen.getAllByText('Supports').length).toBeGreaterThan(0);
    expect(screen.queryByText('Positions')).not.toBeInTheDocument();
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

const mixedCoverageTimelineFixture: PortfolioAccountValuationTimelinePoint[] = [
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
      {
        portfolioPositionId: 'position-euro',
        positionLabel: 'Fonds euro',
        positionSymbol: null,
        value: '100.00',
      },
    ],
    totalValue: '600.00',
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: 2,
      valuedPositionsCount: 2,
    },
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  },
  {
    cashBalance: '100.00',
    positionValueTotal: '400.00',
    positions: [
      {
        portfolioPositionId: 'position-world',
        positionLabel: 'Amundi MSCI World',
        positionSymbol: 'CW8',
        value: '400.00',
      },
    ],
    totalValue: '500.00',
    valuationCoverage: {
      isComplete: false,
      totalPositionsCount: 2,
      valuedPositionsCount: 1,
    },
    valuedAt: new Date('2026-01-02T00:00:00.000Z'),
  },
];
