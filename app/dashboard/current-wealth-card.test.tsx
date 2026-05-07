import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { CurrentWealthCard } from './current-wealth-card';

describe('CurrentWealthCard', () => {
  it('renders the latest consolidated wealth value', () => {
    render(
      <CurrentWealthCard
        currency="EUR"
        currentWealth={{
          cashBalance: '23456.78',
          positionValueTotal: '100000.00',
          totalValue: '123456.78',
          valuedAccountsCount: 3,
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        }}
      />,
    );

    expect(screen.getByText('Valeur du patrimoine')).toBeInTheDocument();
    expect(screen.getByText('123 456,78 €')).toBeInTheDocument();
    expect(screen.getByText('Positions valorisées')).toBeInTheDocument();
    expect(screen.getByText('100 000,00 €')).toBeInTheDocument();
    expect(screen.getByText('Liquidités')).toBeInTheDocument();
    expect(screen.getByText('23 456,78 €')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Dernière valeur totale connue au 02/05/2026, calculée à partir des dernières valorisations saisies sur vos comptes.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('3 comptes valorisés')).not.toBeInTheDocument();
  });

  it('renders an empty state without a current wealth value', () => {
    render(<CurrentWealthCard currency="EUR" currentWealth={null} />);

    expect(screen.getByText('Aucune valorisation')).toBeInTheDocument();
    expect(screen.getByText('Valoriser un compte')).toBeInTheDocument();
  });
});
