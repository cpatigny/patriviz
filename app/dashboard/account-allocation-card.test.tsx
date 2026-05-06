import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import type { PortfolioWealthValuationTimelinePoint } from '@/lib/types/portfolio';

import { AccountAllocationCard } from './account-allocation-card';

describe('AccountAllocationCard', () => {
  it('renders latest account values sorted by current value', () => {
    render(
      <AccountAllocationCard currency="EUR" timeline={wealthTimelineFixture} />,
    );

    const rows = screen.getAllByRole('article');

    expect(within(rows[0]!).getByText('PEA')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('60 %')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Assurance-vie')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('30 %')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Crypto')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('10 %')).toBeInTheDocument();
    expect(screen.getByText('60 000,00 €')).toBeInTheDocument();
  });

  it('renders an empty state without valuation data', () => {
    render(<AccountAllocationCard currency="EUR" timeline={[]} />);

    expect(
      screen.getByText(/Ajoutez une valorisation sur un compte/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Voir les comptes')).toBeInTheDocument();
  });

  it('explains when valuation data exists but allocation percentages are not meaningful', () => {
    render(
      <AccountAllocationCard
        currency="EUR"
        timeline={[
          {
            accounts: [
              {
                accountId: 'account-1',
                accountName: 'Compte négatif',
                cashBalance: '0.00',
                positionValueTotal: '-100.00',
                totalValue: '-100.00',
              },
            ],
            totalValue: '-100.00',
            valuedAt: new Date('2026-05-02T00:00:00.000Z'),
          },
        ]}
      />,
    );

    expect(screen.getByText('Répartition indisponible')).toBeInTheDocument();
    expect(screen.queryByText('Voir les comptes')).not.toBeInTheDocument();
  });
});

const wealthTimelineFixture: PortfolioWealthValuationTimelinePoint[] = [
  {
    accounts: [
      {
        accountId: 'account-crypto',
        accountName: 'Crypto',
        cashBalance: '0.00',
        positionValueTotal: '6000.00',
        totalValue: '6000.00',
      },
      {
        accountId: 'account-pea',
        accountName: 'PEA',
        cashBalance: '0.00',
        positionValueTotal: '36000.00',
        totalValue: '36000.00',
      },
      {
        accountId: 'account-life',
        accountName: 'Assurance-vie',
        cashBalance: '0.00',
        positionValueTotal: '18000.00',
        totalValue: '18000.00',
      },
    ],
    totalValue: '60000.00',
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  },
];
