import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import type { PortfolioInvestmentValueTimelinePoint } from '@/lib/portfolio/portfolio-performance';
import { mockResizeObserver } from '@/tests/support/dom';

import { InvestmentValueChart } from './investment-value-chart';

describe('InvestmentValueChart', () => {
  it('renders an empty state without measurable investment timeline points', () => {
    render(<InvestmentValueChart currency="EUR" timeline={[]} />);

    expect(screen.getByText('Comparaison indisponible')).toBeInTheDocument();
    expect(screen.getByText(/Ajoutez des apports/)).toBeInTheDocument();
  });

  it('renders net contributions, total wealth, and range controls', () => {
    mockResizeObserver();

    render(
      <InvestmentValueChart currency="EUR" timeline={investmentTimeline} />,
    );

    expect(
      screen.getByText('Apports nets et patrimoine total'),
    ).toBeInTheDocument();
    expect(screen.getByText('500,00 €')).toBeInTheDocument();
    expect(
      screen.getByRole('group', {
        name: 'Période du graphique apports nets et patrimoine total',
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Patrimoine total').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Apports nets').length).toBeGreaterThan(0);
    expect(
      screen
        .getByText('Apports nets et patrimoine total')
        .closest('[data-slot="card"]'),
    ).toHaveClass('min-w-0', 'overflow-hidden');
  });
});

const investmentTimeline: PortfolioInvestmentValueTimelinePoint[] = [
  {
    investedValue: '1500.00',
    totalValue: '2000.00',
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  },
  {
    investedValue: '1000.00',
    totalValue: '1200.00',
    valuedAt: new Date('2026-04-02T00:00:00.000Z'),
  },
];
