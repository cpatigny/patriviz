import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import { AccountAllocationCard } from './account-allocation-card';

describe('AccountAllocationCard', () => {
  it('renders latest account values sorted by current value', () => {
    render(
      <AccountAllocationCard
        currency="EUR"
        allocation={{
          hasValuationData: true,
          rows: [
            {
              detail: 'Titres et supports',
              id: 'account-pea',
              label: 'PEA',
              percentage: 54.545,
              totalValue: 36000,
            },
            {
              detail: 'Supports valorisés',
              id: 'account-life',
              label: 'Assurance-vie',
              percentage: 27.273,
              totalValue: 18000,
            },
            {
              detail: 'Solde bancaire',
              id: 'account-livret',
              label: 'Livret A',
              percentage: 9.091,
              totalValue: 6000,
            },
          ],
          totalValue: 60000,
        }}
      />,
    );

    const allocationList = screen.getByRole('list', {
      name: 'Comptes dans la répartition',
    });
    const rows = within(allocationList).getAllByRole('listitem');

    expect(screen.getByLabelText(/^Par compte :/)).toBeInTheDocument();
    expect(allocationList.closest('[data-slot="scroll-area"]')).toHaveClass(
      'max-h-[28rem]',
      'data-[overflow-y-end]:after:opacity-100',
    );
    expect(
      allocationList
        .closest('[data-slot="scroll-area"]')
        ?.querySelector('[data-slot="scroll-area-scrollbar"]'),
    ).not.toBeInTheDocument();
    expect(within(rows[0]!).getByText('PEA')).toBeInTheDocument();
    expect(
      within(rows[0]!).getByText('Titres et supports'),
    ).toBeInTheDocument();
    expect(within(rows[0]!).getByText('54,5 %')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Assurance-vie')).toBeInTheDocument();
    expect(
      within(rows[1]!).getByText('Supports valorisés'),
    ).toBeInTheDocument();
    expect(within(rows[1]!).getByText('27,3 %')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Livret A')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Solde bancaire')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('9,1 %')).toBeInTheDocument();
    expect(screen.getByText('60 000,00 €')).toBeInTheDocument();
    expect(screen.getAllByRole('meter')).toHaveLength(3);
  });

  it('renders an empty state without valuation data', () => {
    render(
      <AccountAllocationCard
        currency="EUR"
        allocation={{ hasValuationData: false, rows: [], totalValue: 0 }}
      />,
    );

    expect(
      screen.getByText(/Ajoutez une valorisation ou un solde sur un compte/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Voir les comptes')).toBeInTheDocument();
  });

  it('shows negative account values outside the visual distribution', () => {
    render(
      <AccountAllocationCard
        currency="EUR"
        allocation={{
          hasValuationData: true,
          rows: [
            {
              detail: 'Titres et supports',
              id: 'account-negative',
              label: 'PEA test',
              percentage: -4.9,
              totalValue: -555,
            },
          ],
          totalValue: 11345,
        }}
      />,
    );

    expect(screen.getByText('-555,00 €')).toHaveClass('text-red-300');
    expect(
      screen.getByText('Solde négatif · Hors répartition'),
    ).toBeInTheDocument();
    expect(screen.queryByText('-4,9 %')).not.toBeInTheDocument();
    expect(screen.queryByRole('meter')).not.toBeInTheDocument();
  });

  it('explains when valuation data exists but allocation percentages are not meaningful', () => {
    render(
      <AccountAllocationCard
        currency="EUR"
        allocation={{ hasValuationData: true, rows: [], totalValue: -100 }}
      />,
    );

    expect(screen.getByText('Répartition indisponible')).toBeInTheDocument();
    expect(screen.queryByText('Voir les comptes')).not.toBeInTheDocument();
  });
});
