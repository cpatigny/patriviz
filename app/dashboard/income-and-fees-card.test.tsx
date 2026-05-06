import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { IncomeAndFeesCard } from './income-and-fees-card';

describe('IncomeAndFeesCard', () => {
  it('renders dividend income and fees paid', () => {
    render(
      <IncomeAndFeesCard
        currency="EUR"
        incomeAndFees={{
          dividendsTotal: '125.50',
          feesTotal: '18.25',
        }}
      />,
    );

    expect(screen.getByText('Revenus et frais')).toBeInTheDocument();
    expect(screen.getAllByText('125,50 €')).toHaveLength(2);
    expect(screen.getByText('Dividendes')).toBeInTheDocument();
    expect(screen.getByText('Frais')).toBeInTheDocument();
    expect(screen.getByText('18,25 €')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Dividendes encaissés et frais saisis dans l’historique.',
      ),
    ).toBeInTheDocument();
  });
});
