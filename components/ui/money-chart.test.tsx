import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import { Line } from 'recharts';

import { mockResizeObserver } from '@/tests/support/dom';

import {
  filterMoneyChartTimelineByRange,
  getMoneyLineChartYAxisDomain,
  MoneyLineChartFrame,
  MONEY_LINE_CHART_GRID_PROPS,
  MoneyChartTimeRangeSelector,
  useCompactMoneyChartLayout,
  type MoneyChartTimeRange,
} from './money-chart';

describe('filterMoneyChartTimelineByRange', () => {
  it.each([
    ['1M', '2026-03-31', '2026-02-28'],
    ['1M', '2024-03-31', '2024-02-29'],
    ['6M', '2026-08-31', '2026-02-28'],
    ['1Y', '2024-02-29', '2023-02-28'],
    ['1M', '2026-01-15', '2025-12-15'],
  ] as const)('clamps %s ending %s to %s inclusively', (range, end, start) => {
    const cutoff = new Date(start + 'T12:34:56.789Z');
    const latest = { valuedAt: new Date(end + 'T12:34:56.789Z') };
    const first = { valuedAt: cutoff };
    const earlier = { valuedAt: new Date(cutoff.getTime() - 1) };
    expect(
      filterMoneyChartTimelineByRange([earlier, first, latest], range),
    ).toEqual([first, latest]);
  });

  it.each<{
    expectedLabels: string[];
    range: MoneyChartTimeRange;
  }>([
    { expectedLabels: ['latest', 'last-month'], range: '1M' },
    { expectedLabels: ['latest', 'last-month', 'six-months'], range: '6M' },
    {
      expectedLabels: ['latest', 'last-month', 'six-months', 'one-year'],
      range: '1Y',
    },
    {
      expectedLabels: ['latest', 'last-month', 'six-months', 'one-year', 'old'],
      range: 'ALL',
    },
  ])(
    'keeps only $range timeline points ending at the latest point',
    ({ expectedLabels, range }) => {
      const filteredTimeline = filterMoneyChartTimelineByRange(
        timelineFixture,
        range,
      );

      expect(filteredTimeline.map((point) => point.label)).toEqual(
        expectedLabels,
      );
    },
  );

  it('uses the latest point even when the input is not sorted newest first', () => {
    const filteredTimeline = filterMoneyChartTimelineByRange(
      [...timelineFixture].reverse(),
      '1M',
    );

    expect(filteredTimeline.map((point) => point.label)).toEqual([
      'last-month',
      'latest',
    ]);
  });

  it('filters timeline points by a custom inclusive date range', () => {
    const filteredTimeline = filterMoneyChartTimelineByRange(
      timelineFixture,
      'CUSTOM',
      {
        from: new Date('2025-11-10T00:00:00.000Z'),
        to: new Date('2026-04-10T00:00:00.000Z'),
      },
    );

    expect(filteredTimeline.map((point) => point.label)).toEqual([
      'last-month',
      'six-months',
    ]);
  });

  it('does not apply a custom range until both bounds are selected', () => {
    const filteredTimeline = filterMoneyChartTimelineByRange(
      timelineFixture,
      'CUSTOM',
      {
        from: new Date('2026-04-10T00:00:00.000Z'),
      },
    );

    expect(filteredTimeline.map((point) => point.label)).toEqual([
      'latest',
      'last-month',
      'six-months',
      'one-year',
      'old',
    ]);
  });

  it('does not apply a same-day custom range produced by the first calendar click', () => {
    const firstClickedDay = new Date('2026-04-10T00:00:00.000Z');
    const filteredTimeline = filterMoneyChartTimelineByRange(
      timelineFixture,
      'CUSTOM',
      {
        from: firstClickedDay,
        to: firstClickedDay,
      },
    );

    expect(filteredTimeline.map((point) => point.label)).toEqual([
      'latest',
      'last-month',
      'six-months',
      'one-year',
      'old',
    ]);
  });
});

describe('MoneyChartTimeRangeSelector', () => {
  it('shows hoverable preset buttons and the custom range trigger', () => {
    render(
      <MoneyChartTimeRangeSelector
        customRange={undefined}
        label="Période du graphique"
        onCustomRangeChange={() => {}}
        onRangeChange={() => {}}
        range="ALL"
      />,
    );

    expect(
      screen.getByRole('group', { name: 'Période du graphique' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1M' })).toHaveClass(
      'hover:!bg-[var(--app-chart-control-hover)]',
    );
    expect(
      screen.getByRole('button', {
        name: /Période du graphique personnalisée/i,
      }),
    ).toBeInTheDocument();
  });
});

describe('MoneyLineChartFrame', () => {
  it('uses a restrained finance grid instead of a dense decorative grid', () => {
    expect(MONEY_LINE_CHART_GRID_PROPS).toEqual({
      strokeDasharray: '2 8',
      strokeOpacity: 0.45,
      vertical: false,
    });
  });

  it('pads the Y axis around visible values without forcing zero', () => {
    const [min, max] = getMoneyLineChartYAxisDomain([248000, 290000]);

    expect(min).toBeGreaterThan(0);
    expect(min).toBeLessThan(248000);
    expect(max).toBeGreaterThan(290000);
  });

  it('renders the shared money chart container with chart-specific lines', () => {
    mockResizeObserver();

    const { container } = render(
      <MoneyLineChartFrame
        config={{
          value: {
            color: 'var(--accent)',
            label: 'Valeur',
          },
        }}
        currency="EUR"
        data={[
          {
            value: 1200,
            valuedAt: new Date('2026-05-10T00:00:00.000Z').getTime(),
          },
        ]}
      >
        <Line dataKey="value" stroke="var(--color-value)" />
      </MoneyLineChartFrame>,
    );

    expect(container.querySelector('[data-slot="chart"]')).toBeInTheDocument();
  });

  it('uses compact plotting settings on narrow screens', async () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn((query: string) => ({
        addEventListener: jest.fn(),
        addListener: jest.fn(),
        dispatchEvent: jest.fn(),
        matches: true,
        media: query,
        onchange: null,
        removeEventListener: jest.fn(),
        removeListener: jest.fn(),
      })),
    });

    function CompactLayoutProbe() {
      const layout = useCompactMoneyChartLayout();

      return (
        <output>
          {layout.isCompact ? 'compact' : 'regular'}:{layout.margin.right}
        </output>
      );
    }

    render(<CompactLayoutProbe />);

    await waitFor(() => {
      expect(screen.getByText('compact:6')).toBeInTheDocument();
    });
  });
});

const timelineFixture = [
  {
    label: 'latest',
    valuedAt: new Date('2026-05-10T00:00:00.000Z'),
  },
  {
    label: 'last-month',
    valuedAt: new Date('2026-04-10T00:00:00.000Z'),
  },
  {
    label: 'six-months',
    valuedAt: new Date('2025-11-10T00:00:00.000Z'),
  },
  {
    label: 'one-year',
    valuedAt: new Date('2025-05-10T00:00:00.000Z'),
  },
  {
    label: 'old',
    valuedAt: new Date('2025-05-09T00:00:00.000Z'),
  },
];
