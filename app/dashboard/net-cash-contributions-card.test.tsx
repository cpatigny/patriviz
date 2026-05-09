import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { NetCashContributionsCard } from './net-cash-contributions-card';

describe('NetCashContributionsCard', () => {
  it('renders net deposits minus withdrawals', () => {
    render(
      <NetCashContributionsCard
        breakdownRows={[
          {
            accountId: 'account-1',
            accountName: 'PEA',
            secondaryLabel: 'PEA',
            value: '12500.50',
          },
        ]}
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
    expect(screen.getByText('Détail par compte')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Voir le détail : Détail par compte',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('PEA')).not.toBeInTheDocument();
  });

  it('renders negative net contributions after withdrawals', () => {
    render(
      <NetCashContributionsCard
        breakdownRows={[]}
        currency="EUR"
        netCashContributions="-300.00"
      />,
    );

    expect(screen.getByText('-300,00 €')).toBeInTheDocument();
  });
});
