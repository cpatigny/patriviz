import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { NetCashContributionsCard } from './net-cash-contributions-card';

describe('NetCashContributionsCard', () => {
  it('renders net deposits minus withdrawals', () => {
    render(
      <NetCashContributionsCard
        currency="EUR"
        netCashContributions="12500.50"
      />,
    );

    expect(screen.getByText('Apports nets')).toBeInTheDocument();
    expect(screen.getByText('12 500,50 €')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Versements moins retraits saisis sur vos comptes actifs, épargne bancaire incluse. Les revenus et frais restent affichés séparément.',
      ),
    ).toBeInTheDocument();
  });

  it('renders negative net contributions after withdrawals', () => {
    render(
      <NetCashContributionsCard
        currency="EUR"
        netCashContributions="-300.00"
      />,
    );

    expect(screen.getByText('-300,00 €')).toBeInTheDocument();
  });
});
