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
          incomeTotal: '195.50',
          otherIncomeTotal: '15.00',
        }}
      />,
    );

    expect(screen.getByText('Revenus et frais')).toBeInTheDocument();
    expect(screen.getByText('195,50 €')).toBeInTheDocument();
    expect(screen.getByText('Dividendes')).toBeInTheDocument();
    expect(screen.getByText('Coupons')).toBeInTheDocument();
    expect(screen.getByText('Distributions')).toBeInTheDocument();
    expect(screen.getByText('Intérêts et autres revenus')).toBeInTheDocument();
    expect(screen.getByText('Frais')).toBeInTheDocument();
    expect(screen.getByText('125,50 €')).toBeInTheDocument();
    expect(screen.getByText('30,00 €')).toBeInTheDocument();
    expect(screen.getByText('25,00 €')).toBeInTheDocument();
    expect(screen.getByText('15,00 €')).toBeInTheDocument();
    expect(screen.getByText('18,25 €')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Revenus saisis dans l’historique (dividendes, coupons, distributions, intérêts) et frais payés.',
      ),
    ).toBeInTheDocument();
  });
});
