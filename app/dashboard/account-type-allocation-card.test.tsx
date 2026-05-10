import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioWealthValuationTimelinePoint } from '@/lib/types/portfolio';

import { AccountTypeAllocationCard } from './account-type-allocation-card';

describe('AccountTypeAllocationCard', () => {
  it('renders latest wealth allocation grouped by account family', () => {
    mockResizeObserver();

    render(
      <AccountTypeAllocationCard
        currency="EUR"
        timeline={wealthTimelineFixture}
      />,
    );

    expect(screen.getByText('Valeur par type de compte')).toBeInTheDocument();
    expect(screen.getByText('72 000,00 €')).toBeInTheDocument();

    const allocationList = screen.getByRole('list', {
      name: 'Types de comptes dans la répartition',
    });
    const rows = within(allocationList).getAllByRole('listitem');

    expect(rows).toHaveLength(6);
    expect(within(rows[0]!).getByText('Bourse')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('PEA, CTO')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('50 %')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Assurance-vie')).toBeInTheDocument();
    expect(
      within(rows[1]!).getByText('Contrats d’assurance-vie'),
    ).toBeInTheDocument();
    expect(within(rows[1]!).getByText('25 %')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Crypto')).toBeInTheDocument();
    expect(within(rows[3]!).getByText('Épargne bancaire')).toBeInTheDocument();
    expect(
      within(rows[3]!).getByText(
        'Livret A, LDDS, LEP, PEL, CEL, compte à terme, autre',
      ),
    ).toBeInTheDocument();
    expect(within(rows[4]!).getByText('Épargne retraite')).toBeInTheDocument();
    expect(within(rows[4]!).getByText('PER individuel')).toBeInTheDocument();
    expect(within(rows[5]!).getByText('Épargne salariale')).toBeInTheDocument();
    expect(
      within(rows[5]!).getByText('PEE, PERCO / PERECO'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('meter')).toHaveLength(6);
  });

  it('renders an empty state without valuation data', () => {
    render(<AccountTypeAllocationCard currency="EUR" timeline={[]} />);

    expect(
      screen.getByText(/voir la répartition par type de compte/i),
    ).toBeInTheDocument();
  });

  it('explains when allocation percentages are not meaningful', () => {
    render(
      <AccountTypeAllocationCard
        currency="EUR"
        timeline={[
          {
            accounts: [
              {
                accountId: 'account-negative',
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

const wealthTimelineFixture: PortfolioWealthValuationTimelinePoint[] = [
  {
    accounts: [
      {
        accountId: 'account-bank',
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
        positionValueTotal: '26000.00',
        supportValueTotal: '0.00',
        totalValue: '26000.00',
        valuationFamily: 'POSITION',
      },
      {
        accountId: 'account-cto',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
        accountName: 'CTO',
        balanceValueTotal: '0.00',
        cashBalance: '0.00',
        positionValueTotal: '10000.00',
        supportValueTotal: '0.00',
        totalValue: '10000.00',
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
      {
        accountId: 'account-per',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
        accountName: 'PER',
        balanceValueTotal: '0.00',
        cashBalance: '0.00',
        positionValueTotal: '0.00',
        supportValueTotal: '3000.00',
        totalValue: '3000.00',
        valuationFamily: 'SUPPORT',
      },
      {
        accountId: 'account-pee',
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
        accountName: 'PEE',
        balanceValueTotal: '0.00',
        cashBalance: '0.00',
        positionValueTotal: '0.00',
        supportValueTotal: '3000.00',
        totalValue: '3000.00',
        valuationFamily: 'SUPPORT',
      },
    ],
    totalValue: '72000.00',
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  },
];
