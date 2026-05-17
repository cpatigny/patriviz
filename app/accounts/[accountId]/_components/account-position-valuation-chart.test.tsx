import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountValuationTimelinePoint } from '@/lib/types/portfolio';

import { AccountPositionValuationChart } from './account-position-valuation-chart';

describe('AccountPositionValuationChart', () => {
  it('renders one legend series per valued position', () => {
    mockResizeObserver();

    render(
      <AccountPositionValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        positionIds={['position-world', 'position-euro']}
        timeline={accountTimelineFixture}
      />,
    );

    expect(screen.getByText('Valorisation par position')).toBeInTheDocument();
    expect(screen.getByText('Amundi MSCI World (CW8)')).toBeInTheDocument();
    expect(screen.getByText('Fonds euro')).toBeInTheDocument();
    expect(screen.queryByText('Total du compte')).not.toBeInTheDocument();
    expect(screen.queryByText('Liquidités')).not.toBeInTheDocument();
  });

  it('ignores positions outside of the requested position set', () => {
    mockResizeObserver();

    render(
      <AccountPositionValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        positionIds={['position-world']}
        timeline={accountTimelineFixture}
      />,
    );

    expect(screen.getByText('Amundi MSCI World (CW8)')).toBeInTheDocument();
    expect(screen.queryByText('Fonds euro')).not.toBeInTheDocument();
  });

  it('shows an empty chart state when active positions have no valuations', () => {
    render(
      <AccountPositionValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        positionIds={['position-world']}
        timeline={[]}
      />,
    );

    expect(screen.getByText('Aucune position valorisée')).toBeInTheDocument();
    expect(
      screen.getByText(/Les lignes apparaîtront dès qu’au moins une position/i),
    ).toBeInTheDocument();
  });

  it('keeps the position name in the legend when the chart only has one point', () => {
    mockResizeObserver();

    render(
      <AccountPositionValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        positionIds={['position-world']}
        timeline={[accountTimelineFixture[0]!]}
      />,
    );

    expect(
      screen.getAllByText('Amundi MSCI World (CW8)').length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Point disponible')).not.toBeInTheDocument();
  });

  it('warns when selected positions have missing valuation points', () => {
    mockResizeObserver();

    render(
      <AccountPositionValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        positionIds={['position-world', 'position-euro']}
        timeline={gappedAccountTimelineFixture}
      />,
    );

    expect(screen.getByText('Données incomplètes')).toBeInTheDocument();
  });

  it('applies the selected date range to missing position warnings', () => {
    mockResizeObserver();

    render(
      <AccountPositionValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        positionIds={['position-world', 'position-euro']}
        timeline={oldGappedAccountTimelineFixture}
      />,
    );

    expect(screen.getByText(/Donn.es incompl.tes/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '1M' }));

    expect(screen.queryByText(/Donn.es incompl.tes/)).not.toBeInTheDocument();
  });

  it('does not warn when a selected position was not expected yet', () => {
    mockResizeObserver();

    render(
      <AccountPositionValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        positionIds={['position-world', 'position-later']}
        timeline={laterPositionAccountTimelineFixture}
      />,
    );

    expect(screen.queryByText('Données incomplètes')).not.toBeInTheDocument();
  });

  it('defaults to five positions and lets users choose another position', () => {
    mockResizeObserver();

    render(
      <AccountPositionValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        currency="EUR"
        positionIds={[
          'position-1',
          'position-2',
          'position-3',
          'position-4',
          'position-5',
          'position-6',
        ]}
        timeline={largeAccountTimelineFixture}
      />,
    );

    expect(screen.getAllByText('Position 1').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Position 5').length).toBeGreaterThan(0);
    expect(screen.queryByText('Position 6')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Masquer Position 5' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Positions affichées/i }),
    );
    fireEvent.click(screen.getByText('Position 6'));

    expect(screen.getAllByText('Position 6').length).toBeGreaterThan(0);
  });

  it('uses support wording for amount-based wrappers', () => {
    mockResizeObserver();

    render(
      <AccountPositionValuationChart
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        currency="EUR"
        positionIds={['position-world', 'position-euro']}
        timeline={accountTimelineFixture}
      />,
    );

    expect(screen.getByText('Valorisation par support')).toBeInTheDocument();
    expect(screen.getByText('Supports suivis')).toBeInTheDocument();
    expect(
      screen.getByText(/Évolution individuelle des supports valorisés/i),
    ).toBeInTheDocument();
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

const accountTimelineFixture: PortfolioAccountValuationTimelinePoint[] = [
  {
    cashBalance: '100.00',
    positionValueTotal: '900.00',
    positions: [
      {
        portfolioPositionId: 'position-world',
        positionLabel: 'Amundi MSCI World',
        positionSymbol: 'CW8',
        value: '650.00',
      },
      {
        portfolioPositionId: 'position-euro',
        positionLabel: 'Fonds euro',
        positionSymbol: null,
        value: '250.00',
      },
    ],
    totalValue: '1000.00',
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: 2,
      valuedPositionsCount: 2,
    },
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  },
  {
    cashBalance: '150.00',
    positionValueTotal: '850.00',
    positions: [
      {
        portfolioPositionId: 'position-world',
        positionLabel: 'Amundi MSCI World',
        positionSymbol: 'CW8',
        value: '600.00',
      },
      {
        portfolioPositionId: 'position-euro',
        positionLabel: 'Fonds euro',
        positionSymbol: null,
        value: '250.00',
      },
    ],
    totalValue: '1000.00',
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: 2,
      valuedPositionsCount: 2,
    },
    valuedAt: new Date('2026-04-02T00:00:00.000Z'),
  },
];

const largeAccountTimelineFixture: PortfolioAccountValuationTimelinePoint[] = [
  {
    cashBalance: '100.00',
    positionValueTotal: '2100.00',
    positions: Array.from({ length: 6 }, (_, index) => ({
      portfolioPositionId: `position-${index + 1}`,
      positionLabel: `Position ${index + 1}`,
      positionSymbol: null,
      value: String((6 - index) * 100),
    })),
    totalValue: '2200.00',
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: 6,
      valuedPositionsCount: 6,
    },
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  },
  {
    cashBalance: '150.00',
    positionValueTotal: '1950.00',
    positions: Array.from({ length: 6 }, (_, index) => ({
      portfolioPositionId: `position-${index + 1}`,
      positionLabel: `Position ${index + 1}`,
      positionSymbol: null,
      value: String((6 - index) * 95),
    })),
    totalValue: '2100.00',
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: 6,
      valuedPositionsCount: 6,
    },
    valuedAt: new Date('2026-04-02T00:00:00.000Z'),
  },
];

const gappedAccountTimelineFixture: PortfolioAccountValuationTimelinePoint[] = [
  {
    cashBalance: '100.00',
    positionValueTotal: '900.00',
    positions: [
      {
        portfolioPositionId: 'position-world',
        positionLabel: 'Amundi MSCI World',
        positionSymbol: 'CW8',
        value: '650.00',
      },
      {
        portfolioPositionId: 'position-euro',
        positionLabel: 'Fonds euro',
        positionSymbol: null,
        value: '250.00',
      },
    ],
    totalValue: '1000.00',
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: 2,
      valuedPositionsCount: 2,
    },
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  },
  {
    cashBalance: '150.00',
    positionValueTotal: '600.00',
    positions: [
      {
        portfolioPositionId: 'position-world',
        positionLabel: 'Amundi MSCI World',
        positionSymbol: 'CW8',
        value: '600.00',
      },
    ],
    totalValue: '750.00',
    valuationCoverage: {
      isComplete: false,
      totalPositionsCount: 2,
      valuedPositionsCount: 1,
    },
    valuedAt: new Date('2026-04-02T00:00:00.000Z'),
  },
];

const oldGappedAccountTimelineFixture: PortfolioAccountValuationTimelinePoint[] =
  [
    {
      cashBalance: '100.00',
      positionValueTotal: '900.00',
      positions: [
        {
          portfolioPositionId: 'position-world',
          positionLabel: 'Amundi MSCI World',
          positionSymbol: 'CW8',
          value: '650.00',
        },
        {
          portfolioPositionId: 'position-euro',
          positionLabel: 'Fonds euro',
          positionSymbol: null,
          value: '250.00',
        },
      ],
      totalValue: '1000.00',
      valuationCoverage: {
        isComplete: true,
        totalPositionsCount: 2,
        valuedPositionsCount: 2,
      },
      valuedAt: new Date('2026-05-02T00:00:00.000Z'),
    },
    {
      cashBalance: '150.00',
      positionValueTotal: '600.00',
      positions: [
        {
          portfolioPositionId: 'position-world',
          positionLabel: 'Amundi MSCI World',
          positionSymbol: 'CW8',
          value: '600.00',
        },
      ],
      totalValue: '750.00',
      valuationCoverage: {
        isComplete: false,
        totalPositionsCount: 2,
        valuedPositionsCount: 1,
      },
      valuedAt: new Date('2026-01-02T00:00:00.000Z'),
    },
  ];

const laterPositionAccountTimelineFixture: PortfolioAccountValuationTimelinePoint[] =
  [
    {
      cashBalance: '100.00',
      positionValueTotal: '2100.00',
      positions: [
        {
          portfolioPositionId: 'position-world',
          positionLabel: 'Amundi MSCI World',
          positionSymbol: 'CW8',
          value: '1200.00',
        },
        {
          portfolioPositionId: 'position-later',
          positionLabel: 'Air Liquide',
          positionSymbol: 'AI',
          value: '900.00',
        },
      ],
      totalValue: '2200.00',
      valuationCoverage: {
        expectedPositionIds: ['position-world', 'position-later'],
        isComplete: true,
        totalPositionsCount: 2,
        valuedPositionsCount: 2,
      },
      valuedAt: new Date('2026-04-30T00:00:00.000Z'),
    },
    {
      cashBalance: '150.00',
      positionValueTotal: '1200.00',
      positions: [
        {
          portfolioPositionId: 'position-world',
          positionLabel: 'Amundi MSCI World',
          positionSymbol: 'CW8',
          value: '1200.00',
        },
      ],
      totalValue: '1350.00',
      valuationCoverage: {
        expectedPositionIds: ['position-world'],
        isComplete: true,
        totalPositionsCount: 1,
        valuedPositionsCount: 1,
      },
      valuedAt: new Date('2025-12-31T00:00:00.000Z'),
    },
  ];
