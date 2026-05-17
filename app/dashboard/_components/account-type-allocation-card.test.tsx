import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import { AccountTypeAllocationCard } from './account-type-allocation-card';

describe('AccountTypeAllocationCard', () => {
  it('renders account-family allocation rows prepared by the server', () => {
    mockResizeObserver();

    render(
      <AccountTypeAllocationCard
        currency="EUR"
        allocation={{
          hasValuationData: true,
          rows: [
            {
              color: '#38bdf8',
              detail: 'PEA, CTO',
              family: 'brokerage',
              label: 'Bourse',
              percentage: 50,
              totalValue: 36000,
            },
            {
              color: '#22c55e',
              detail: "Contrats d'assurance-vie",
              family: 'lifeInsurance',
              label: 'Assurance-vie',
              percentage: 25,
              totalValue: 18000,
            },
          ],
          totalValue: 54000,
        }}
      />,
    );

    expect(screen.getByText('Valeur par type de compte')).toBeInTheDocument();
    expect(screen.getByText('54 000,00 €')).toBeInTheDocument();

    const allocationList = screen.getByRole('list', {
      name: 'Types de comptes dans la répartition',
    });
    const rows = within(allocationList).getAllByRole('listitem');

    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByText('Bourse')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('PEA, CTO')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('50 %')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Assurance-vie')).toBeInTheDocument();
    expect(
      within(rows[1]!).getByText("Contrats d'assurance-vie"),
    ).toBeInTheDocument();
    expect(within(rows[1]!).getByText('25 %')).toBeInTheDocument();
    expect(screen.getAllByRole('meter')).toHaveLength(2);
  });

  it('renders an empty state without valuation data', () => {
    render(
      <AccountTypeAllocationCard
        currency="EUR"
        allocation={{ hasValuationData: false, rows: [], totalValue: 0 }}
      />,
    );

    expect(
      screen.getByText(/voir la répartition par type de compte/i),
    ).toBeInTheDocument();
  });

  it('explains when allocation percentages are not meaningful', () => {
    render(
      <AccountTypeAllocationCard
        currency="EUR"
        allocation={{ hasValuationData: true, rows: [], totalValue: -100 }}
      />,
    );

    expect(screen.getByText('Répartition indisponible')).toBeInTheDocument();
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
