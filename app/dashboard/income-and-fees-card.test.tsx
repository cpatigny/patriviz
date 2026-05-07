import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { IncomeAndFeesCard } from './income-and-fees-card';

describe('IncomeAndFeesCard', () => {
  it('renders typed position income and fees paid', () => {
    render(
      <IncomeAndFeesCard
        currency="EUR"
        incomeAndFees={{
          couponsTotal: '30.00',
          distributionsTotal: '25.00',
          dividendsTotal: '125.50',
          feesTotal: '18.25',
          incomeTotal: '180.50',
          otherIncomeTotal: '0.00',
        }}
      />,
    );

    expect(screen.getByText('Revenus et frais')).toBeInTheDocument();
    expect(screen.getByText('180,50 €')).toBeInTheDocument();
    expect(screen.getByText('Dividendes')).toBeInTheDocument();
    expect(screen.getByText('Coupons')).toBeInTheDocument();
    expect(screen.getByText('Distributions')).toBeInTheDocument();
    expect(screen.getByText('Frais')).toBeInTheDocument();
    expect(screen.getByText('125,50 €')).toBeInTheDocument();
    expect(screen.getByText('30,00 €')).toBeInTheDocument();
    expect(screen.getByText('25,00 €')).toBeInTheDocument();
    expect(screen.getByText('18,25 €')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Revenus de positions et frais saisis dans l’historique.',
      ),
    ).toBeInTheDocument();
  });
});
