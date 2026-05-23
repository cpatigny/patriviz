import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { ChartSeriesSelector } from './chart-series-selector';

describe('ChartSeriesSelector', () => {
  it('allows selected series chips to shrink and wrap without overflowing', () => {
    const selectedSeries = [
      {
        color: '#35d7a4',
        id: 'account-1',
        label:
          'Compte avec un libellé extrêmement long pour vérifier le retour à la ligne',
      },
      {
        color: '#79efc8',
        id: 'account-2',
        label: 'Deuxième compte au nom très détaillé',
      },
    ];

    render(
      <ChartSeriesSelector
        availableSeries={selectedSeries}
        description="Choisir les lignes affichées."
        emptyMessage="Aucun résultat."
        maxSelected={4}
        onSelectedSeriesIdsChange={jest.fn()}
        searchLabel="Rechercher"
        searchPlaceholder="Rechercher"
        selectedSeries={selectedSeries}
        selectedSeriesIds={selectedSeries.map((series) => series.id)}
        title="Choisir les séries"
        triggerLabel="Séries affichées"
      />,
    );

    const longChipLabel = screen.getByText(selectedSeries[0]!.label);
    const longChip = longChipLabel.closest('[data-slot="badge"]');

    expect(longChip).toHaveClass('min-w-0');
    expect(longChip).toHaveClass('max-w-full');
    expect(longChipLabel).toHaveClass('min-w-0');
    expect(longChipLabel).toHaveClass('truncate');
    expect(
      screen.getByRole('button', {
        name: `Masquer ${selectedSeries[0]!.label}`,
      }),
    ).toHaveClass('shrink-0');
  });
});
