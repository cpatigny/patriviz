import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import { AssetTypeAllocationCard } from './asset-type-allocation-card';

describe('AssetTypeAllocationCard', () => {
  it('renders asset allocation rows prepared by the server', () => {
    render(
      <AssetTypeAllocationCard
        currency="EUR"
        allocation={{
          rows: [
            {
              detail: 'Trackers indiciels',
              id: 'etf',
              label: 'ETF',
              percentage: 40,
              totalValue: 4000,
            },
            {
              detail: 'Actions cotées',
              id: 'stocks',
              label: 'Actions',
              percentage: 20,
              totalValue: 2000,
            },
          ],
          totalValue: 6000,
        }}
      />,
    );

    expect(screen.getByText('Valeur par type d’actif')).toBeInTheDocument();
    expect(screen.getByText('6 000,00 €')).toBeInTheDocument();

    const allocationList = screen.getByRole('list', {
      name: 'Types d’actifs dans la répartition',
    });
    const rows = within(allocationList).getAllByRole('listitem');

    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByText('ETF')).toBeInTheDocument();
    expect(
      within(rows[0]!).getByText('Trackers indiciels'),
    ).toBeInTheDocument();
    expect(within(rows[0]!).getByText('40 %')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Actions')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('20 %')).toBeInTheDocument();
    expect(screen.getAllByRole('meter')).toHaveLength(2);
  });

  it('renders an empty state without position valuations', () => {
    render(
      <AssetTypeAllocationCard
        currency="EUR"
        allocation={{ rows: [], totalValue: 0 }}
      />,
    );

    expect(
      screen.getByText(/Ajoutez des valorisations sur vos positions/i),
    ).toBeInTheDocument();
  });
});
