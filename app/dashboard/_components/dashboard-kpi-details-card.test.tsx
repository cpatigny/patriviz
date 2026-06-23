import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { DashboardKpiDetailsCard } from './dashboard-kpi-details-card';

describe('DashboardKpiDetailsCard', () => {
  beforeAll(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn((query: string) => ({
        addEventListener: jest.fn(),
        addListener: jest.fn(),
        dispatchEvent: jest.fn(),
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: jest.fn(),
        removeListener: jest.fn(),
      })),
    });
  });

  it('keeps secondary KPI details visible below the compact strip', () => {
    render(
      <DashboardKpiDetailsCard
        cashBalanceBreakdown={[
          {
            accountId: 'account-1',
            accountName: 'PEA',
            secondaryLabel: 'PEA',
            value: '300.00',
          },
        ]}
        currency="EUR"
        currentWealth={{
          balanceValueTotal: '100.00',
          cashBalance: '300.00',
          positionValueTotal: '1000.00',
          supportValueTotal: '200.00',
          totalValue: '1600.00',
          valuedAccountsCount: 2,
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        }}
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountId: 'account-1',
              accountName: 'PEA',
              afterTaxValueCents: 150000,
              calculationInputs: [
                {
                  amountCents: 160000,
                  label: 'Valeur retenue des supports',
                },
              ],
              confidence: 'high',
              estimatedTaxCents: 10000,
              grossValueCents: 160000,
              missingInputs: [],
              notEstimableReason: null,
              ruleId: null,
              ruleLabel: 'PEA',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'estimated',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'PEA',
              },
              taxableGainCents: 10000,
              warnings: [],
            },
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 150000,
          grossTotalValueCents: 160000,
          grossValueForNotEstimableAccountsCents: 0,
          hasPartialOrNonEstimableAccounts: false,
        }}
        unrealizedGainLoss={{
          amount: '500.00',
          costBasisTotal: '1000.00',
          currentValueTotal: '1500.00',
          excludedCashAccountNames: [],
          excludedCashValueTotal: '0.00',
          excludedUnmeasurablePositions: [],
          excludedUnmeasurablePositionsCount: 0,
          excludedUnmeasurableValueTotal: '0.00',
          rate: 0.5,
        }}
        unrealizedGainLossBreakdown={[
          {
            accountId: 'account-1',
            accountName: 'PEA',
            afterTaxGainCents: 35000,
            grossValue: '500.00',
            secondaryLabel: 'PEA',
            status: 'estimated',
          },
        ]}
        unrealizedGainTaxEstimateSummary={{
          accountEstimates: [],
          afterTaxGainForEstimableAccountsCents: 35000,
          grossGainForNotEstimableAccountsCents: 0,
          grossGainTotalCents: 50000,
          hasPartialOrNonEstimableAccounts: false,
        }}
      />,
    );

    expect(screen.getByText('Détails des indicateurs')).toBeInTheDocument();
    expect(screen.getByText('Composition')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Répartition entre placements valorisés, soldes bancaires et liquidités d’investissement.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Fiscalité du patrimoine')).toBeInTheDocument();
    expect(
      screen.getAllByText(/Elles ne constituent pas un conseil fiscal/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Plus-value latente')).toBeInTheDocument();
    expect(screen.getByText('Plus-value nette estimée')).toBeInTheDocument();
    expect(screen.getByText('350,00 €')).toBeInTheDocument();
    expect(screen.getByText('Brut')).toBeInTheDocument();
    expect(screen.getByText('+50 %')).toBeInTheDocument();
    expect(screen.getByText('500,00 €')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Détail du patrimoine' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Voir le détail : Liquidités d’investissement par compte',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Méthode fiscale' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Voir le détail : Plus-value par compte',
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Méthode fiscale' }));
    expect(
      screen.getByText('Valeur retenue des placements'),
    ).toBeInTheDocument();
  });
});
