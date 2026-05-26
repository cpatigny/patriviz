import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import {
  AccountHistoryFiltersBar,
  getAccountHistoryFilteredItems,
  useAccountHistoryFilters,
  type AccountHistoryFilterState,
} from './account-history-filters';

describe('useAccountHistoryFilters', () => {
  it('filters rows by UTC date range', () => {
    render(<HistoryFilterHarness />);

    expect(screen.getByTestId('filtered-items')).toHaveTextContent(
      'Mai, Juin, Juillet',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Limiter à juin' }));

    expect(screen.getByTestId('filtered-items')).toHaveTextContent('Juin');
    expect(screen.getByTestId('filtered-items')).not.toHaveTextContent('Mai');
    expect(screen.getByTestId('filtered-items')).not.toHaveTextContent(
      'Juillet',
    );
  });
});

describe('getAccountHistoryFilteredItems', () => {
  it('applies search, option, and date filters to visible server rows', () => {
    const filteredItems = getAccountHistoryFilteredItems({
      filters: {
        endDate: '2026-05-05',
        optionValue: 'ETF',
        query: 'cw8',
        startDate: '2026-05-01',
      },
      getDate: (item: FilterableHistoryFixture) => item.date,
      getOptionValue: (item) => item.kind,
      getSearchText: (item) => item.searchText,
      items: [
        {
          date: new Date('2026-05-01T00:00:00.000Z'),
          kind: 'ETF',
          label: 'CW8',
          searchText: 'Amundi MSCI World CW8',
        },
        {
          date: new Date('2026-05-10T00:00:00.000Z'),
          kind: 'CASH',
          label: 'Deposit',
          searchText: 'Virement mensuel',
        },
      ],
    });

    expect(filteredItems).toEqual([expect.objectContaining({ label: 'CW8' })]);
  });
});

describe('AccountHistoryFiltersBar', () => {
  it('keeps filter controls and the optional action accessible', () => {
    const filters: AccountHistoryFilterState = {
      endDate: '',
      optionValue: '__all__',
      query: '',
      startDate: '',
    };

    render(
      <AccountHistoryFiltersBar
        action={<button type="button">Ajouter une opération</button>}
        filters={filters}
        optionLabel="Opération"
        optionPlaceholder="Toutes les opérations"
        options={[{ label: 'Versement', value: 'CASH_DEPOSIT' }]}
        searchLabel="Recherche"
        searchPlaceholder="Position, symbole, note..."
        onFiltersChange={() => undefined}
        onReset={() => undefined}
      />,
    );

    expect(
      screen.getByRole('searchbox', { name: 'Recherche' }),
    ).toHaveAttribute(
      'id',
      expect.stringMatching(/^account-history-filter-recherche-/),
    );
    expect(screen.getByRole('button', { name: /^Période/ })).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Opération' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Réinitialiser les filtres' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter une opération' }),
    ).toBeVisible();
  });

  it('keeps search input ids unique when several filter bars are mounted', () => {
    const filters: AccountHistoryFilterState = {
      endDate: '',
      optionValue: '__all__',
      query: '',
      startDate: '',
    };

    render(
      <>
        <AccountHistoryFiltersBar
          filters={filters}
          searchLabel="Recherche"
          searchPlaceholder="Position, symbole, note..."
          onFiltersChange={() => undefined}
          onReset={() => undefined}
        />
        <AccountHistoryFiltersBar
          filters={filters}
          searchLabel="Recherche"
          searchPlaceholder="Support, symbole, note..."
          onFiltersChange={() => undefined}
          onReset={() => undefined}
        />
      </>,
    );

    const searchInputIds = screen
      .getAllByRole('searchbox', { name: 'Recherche' })
      .map((input) => input.id);

    expect(new Set(searchInputIds).size).toBe(searchInputIds.length);
  });
});

function HistoryFilterHarness() {
  const { filteredItems, filters, setFilters } = useAccountHistoryFilters({
    getDate: (item: HistoryFixture) => item.date,
    getSearchText: (item) => item.label,
    items: historyFixtures,
  });

  return (
    <div>
      <p data-testid="filtered-items">
        {filteredItems.map((item) => item.label).join(', ')}
      </p>
      <button
        type="button"
        onClick={() =>
          setFilters({
            ...filters,
            endDate: '2026-06-30',
            startDate: '2026-06-01',
          })
        }
      >
        Limiter à juin
      </button>
    </div>
  );
}

type HistoryFixture = {
  date: Date;
  label: string;
};

type FilterableHistoryFixture = HistoryFixture & {
  kind: string;
  searchText: string;
};

const historyFixtures: HistoryFixture[] = [
  { date: new Date('2026-05-10T00:00:00.000Z'), label: 'Mai' },
  { date: new Date('2026-06-10T00:00:00.000Z'), label: 'Juin' },
  { date: new Date('2026-07-10T00:00:00.000Z'), label: 'Juillet' },
];
