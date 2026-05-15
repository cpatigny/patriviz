import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioWealthValuationTimelinePoint } from '@/lib/types/portfolio';

import { AccountAllocationCard } from './account-allocation-card';

describe('AccountAllocationCard', () => {
  it('renders latest account values sorted by current value', () => {
    render(
      <AccountAllocationCard currency="EUR" timeline={wealthTimelineFixture} />,
    );

    const allocationList = screen.getByRole('list', {
      name: 'Comptes dans la répartition',
    });
    const rows = within(allocationList).getAllByRole('listitem');

    expect(
      screen.getByLabelText('Aide : Valeur par compte'),
    ).toBeInTheDocument();
    expect(allocationList.closest('[data-slot="scroll-area"]')).toHaveClass(
      'max-h-[28rem]',
      'data-[overflow-y-end]:after:opacity-100',
    );
    expect(
      allocationList
        .closest('[data-slot="scroll-area"]')
        ?.querySelector('[data-slot="scroll-area-scrollbar"]'),
    ).toBeInTheDocument();
    expect(within(rows[0]!).getByText('PEA')).toBeInTheDocument();
    expect(
      within(rows[0]!).getByText('Titres et positions'),
    ).toBeInTheDocument();
    expect(within(rows[0]!).getByText('54,5 %')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Assurance-vie')).toBeInTheDocument();
    expect(
      within(rows[1]!).getByText('Supports valorisés'),
    ).toBeInTheDocument();
    expect(within(rows[1]!).getByText('27,3 %')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Crypto')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('9,1 %')).toBeInTheDocument();
    expect(within(rows[3]!).getByText('Livret A')).toBeInTheDocument();
    expect(within(rows[3]!).getByText('Solde bancaire')).toBeInTheDocument();
    expect(within(rows[3]!).getByText('9,1 %')).toBeInTheDocument();
    expect(screen.getByText('66 000,00 €')).toBeInTheDocument();
    expect(screen.getAllByRole('meter')).toHaveLength(4);
  });

  it('renders an empty state without valuation data', () => {
    render(<AccountAllocationCard currency="EUR" timeline={[]} />);

    expect(
      screen.getByText(/Ajoutez une valorisation ou un solde sur un compte/i),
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
                accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
                accountName: 'Compte négatif',
                balanceValueTotal: '0.00',
                cashBalance: '0.00',
                positionValueTotal: '-100.00',
                supportValueTotal: '0.00',
                totalValue: '-100.00',
                valuationFamily: 'POSITION',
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
        accountId: 'account-livret',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
        accountName: 'Livret A',
        balanceValueTotal: '6000.00',
        cashBalance: '0.00',
        positionValueTotal: '0.00',
        supportValueTotal: '0.00',
        totalValue: '6000.00',
        valuationFamily: 'BALANCE',
      },
      {
        accountId: 'account-crypto',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
        accountName: 'Crypto',
        balanceValueTotal: '0.00',
        cashBalance: '0.00',
        positionValueTotal: '6000.00',
        supportValueTotal: '0.00',
        totalValue: '6000.00',
        valuationFamily: 'POSITION',
      },
      {
        accountId: 'account-pea',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        accountName: 'PEA',
        balanceValueTotal: '0.00',
        cashBalance: '0.00',
        positionValueTotal: '36000.00',
        supportValueTotal: '0.00',
        totalValue: '36000.00',
        valuationFamily: 'POSITION',
      },
      {
        accountId: 'account-life',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        accountName: 'Assurance-vie',
        balanceValueTotal: '0.00',
        cashBalance: '0.00',
        positionValueTotal: '0.00',
        supportValueTotal: '18000.00',
        totalValue: '18000.00',
        valuationFamily: 'SUPPORT',
      },
    ],
    totalValue: '66000.00',
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  },
];
