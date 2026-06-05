import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { mockResizeObserver } from '@/tests/support/dom';

import { UnrealizedGainEvolutionChart } from './unrealized-gain-evolution-chart';

describe('UnrealizedGainEvolutionChart', () => {
  it('shows the latest latent gain amount and can switch to rate mode', () => {
    mockResizeObserver();

    render(
      <UnrealizedGainEvolutionChart
        currency="EUR"
        scope="portfolio"
        timeline={[
          {
            investedValue: '1000.00',
            totalValue: '1250.00',
            valuedAt: new Date('2026-05-10T00:00:00.000Z'),
          },
          {
            investedValue: '1000.00',
            totalValue: '1100.00',
            valuedAt: new Date('2026-04-10T00:00:00.000Z'),
          },
        ]}
      />,
    );

    expect(screen.getByText('Évolution des plus-values')).toBeInTheDocument();
    expect(
      screen.getByText(/Le taux est calculé sur le prix d'achat/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText('250,00 €')[0]).toBeInTheDocument();
    expect(
      screen
        .getByText('Évolution des plus-values')
        .closest('[data-slot="card"]'),
    ).toHaveClass('min-w-0', 'overflow-hidden');

    fireEvent.click(screen.getByRole('button', { name: '%' }));

    expect(screen.getAllByText('+25 %')[0]).toBeInTheDocument();
    expect(screen.getByText('Gain en %')).toBeInTheDocument();
  });

  it('shows an empty state when no cost basis can be measured', () => {
    mockResizeObserver();

    render(
      <UnrealizedGainEvolutionChart
        currency="EUR"
        scope="account"
        timeline={[
          {
            investedValue: '0.00',
            totalValue: '100.00',
            valuedAt: new Date('2026-05-10T00:00:00.000Z'),
          },
        ]}
      />,
    );

    expect(screen.getByText('Plus-values indisponibles')).toBeInTheDocument();
  });
});
