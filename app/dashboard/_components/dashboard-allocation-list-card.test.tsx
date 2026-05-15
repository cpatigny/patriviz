import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import { DashboardAllocationListCard } from './dashboard-allocation-list-card';

describe('DashboardAllocationListCard', () => {
  it('renders ranked allocation rows with a shared scrollable layout', () => {
    render(
      <DashboardAllocationListCard
        currency="EUR"
        description="Répartition test."
        emptyDescription="Aucune donnée."
        listLabel="Lignes de répartition"
        rows={[
          {
            detail: 'Famille principale',
            id: 'first',
            label: 'Première ligne',
            percentage: 75,
            totalValue: 7500,
          },
          {
            detail: 'Famille secondaire',
            id: 'second',
            label: 'Deuxième ligne',
            percentage: 25,
            totalValue: 2500,
          },
        ]}
        title="Carte test"
        totalLabel="Total test"
        totalValue={10000}
      />,
    );

    const allocationList = screen.getByRole('list', {
      name: 'Lignes de répartition',
    });
    const rows = within(allocationList).getAllByRole('listitem');

    expect(screen.getByText('Carte test')).toBeInTheDocument();
    expect(screen.getByText('10 000,00 €')).toBeInTheDocument();
    expect(allocationList.closest('[data-slot="scroll-area"]')).toHaveClass(
      'max-h-[28rem]',
      'data-[overflow-y-end]:after:opacity-100',
    );
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByText('Première ligne')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('75 %')).toBeInTheDocument();
    expect(
      within(rows[1]!).getByText('Famille secondaire'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('meter')).toHaveLength(2);
  });

  it('renders empty and unavailable states with the same card shell', () => {
    const { rerender } = render(
      <DashboardAllocationListCard
        currency="EUR"
        description="Répartition test."
        emptyDescription="Aucune donnée."
        listLabel="Lignes de répartition"
        rows={[]}
        title="Carte test"
        totalLabel="Total test"
        totalValue={0}
      />,
    );

    expect(screen.getByText('Aucune donnée.')).toBeInTheDocument();

    rerender(
      <DashboardAllocationListCard
        currency="EUR"
        description="Répartition test."
        emptyDescription="Aucune donnée."
        hasUnavailableData
        listLabel="Lignes de répartition"
        rows={[]}
        title="Carte test"
        totalLabel="Total test"
        totalValue={0}
        unavailableDescription="La répartition ne peut pas être calculée."
      />,
    );

    expect(screen.getByText('Répartition indisponible')).toBeInTheDocument();
    expect(
      screen.getByText('La répartition ne peut pas être calculée.'),
    ).toBeInTheDocument();
  });
});
