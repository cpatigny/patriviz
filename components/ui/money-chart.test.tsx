import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { Line } from 'recharts';

import {
  filterMoneyChartTimelineByRange,
  MoneyLineChartFrame,
  MoneyChartTimeRangeSelector,
  type MoneyChartTimeRange,
} from './money-chart';

describe('filterMoneyChartTimelineByRange', () => {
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
});

function mockResizeObserver() {
  class TestResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  global.ResizeObserver = TestResizeObserver;
}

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
