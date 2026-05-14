import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { UnrealizedGainLossCard } from './unrealized-gain-loss-card';

describe('UnrealizedGainLossCard', () => {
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

  it('renders an unrealized gain with its cost basis rate', () => {
    render(
      <UnrealizedGainLossCard
        breakdownRows={[
          {
            accountId: 'account-1',
            accountName: 'Assurance-vie',
            secondaryLabel: 'Assurance-vie',
            value: '2500.00',
          },
        ]}
        currency="EUR"
        taxEstimateSummary={{
          accountEstimates: [
            {
              afterTaxGainCents: 200000,
              confidence: 'medium',
              estimatedTaxCents: 50000,
              grossGainCents: 250000,
              missingInputs: [],
              notEstimableReason: null,
              ruleId: 'PFU_2026_CAPITAL_INCOME',
              ruleLabel: 'PFU',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'estimated',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'Test',
              },
              warnings: [],
            },
          ],
          afterTaxGainForEstimableAccountsCents: 200000,
          grossGainForNotEstimableAccountsCents: 0,
          grossGainTotalCents: 250000,
          hasPartialOrNonEstimableAccounts: false,
        }}
        unrealizedGainLoss={{
          amount: '2500.00',
          costBasisTotal: '10000.00',
          currentValueTotal: '12500.00',
          excludedCashAccountNames: [],
          excludedCashValueTotal: '0.00',
          excludedUnmeasurablePositions: [],
          excludedUnmeasurablePositionsCount: 0,
          excludedUnmeasurableValueTotal: '0.00',
          rate: 0.25,
        }}
      />,
    );

    expect(screen.getByText('Plus-value latente')).toBeInTheDocument();
    expect(screen.getByText('2 500,00 €')).toBeInTheDocument();
    expect(screen.getByText('+25 %')).toBeInTheDocument();
    expect(
      screen.getByText('Valeur retenue des positions et supports'),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Aide : Valeur retenue des positions et supports'),
    ).toBeInTheDocument();
    expect(screen.getByText('12 500,00 €')).toBeInTheDocument();
    expect(screen.getByText('Prix de revient retenu')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Aide : Prix de revient retenu'),
    ).toBeInTheDocument();
    expect(screen.getByText('10 000,00 €')).toBeInTheDocument();
    expect(screen.getByText('Après fiscalité estimée')).toBeInTheDocument();
    expect(screen.getByText('2 000,00 €')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Hors liquidités et soldes d’épargne bancaire. Compare uniquement les positions et supports valorisés dont l’historique permet de retrouver un prix de revient fiable.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Plus-value par compte')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Voir le détail : Plus-value par compte',
      }),
    );
    expect(screen.getAllByText('Assurance-vie')).toHaveLength(2);
  });

  it('warns only when valued lines have no usable cost basis', () => {
    render(
      <UnrealizedGainLossCard
        breakdownRows={[]}
        currency="EUR"
        unrealizedGainLoss={{
          amount: '1101.00',
          costBasisTotal: '95000.00',
          currentValueTotal: '96101.00',
          excludedCashAccountNames: ['[Démo] CTO'],
          excludedCashValueTotal: '68245.00',
          excludedUnmeasurablePositions: [
            {
              accountName: '[Démo+] PEA',
              positionLabel: 'FCP Europe Small Caps',
            },
            {
              accountName: '[Démo] Assurance-vie',
              positionLabel: 'SCPI Corum Origin',
            },
          ],
          excludedUnmeasurablePositionsCount: 2,
          excludedUnmeasurableValueTotal: '6720.00',
          rate: 1101 / 95000,
        }}
      />,
    );

    expect(screen.getByText('Calcul partiel')).toBeInTheDocument();
    expect(screen.getByText(/2 positions valoris.es/i)).toBeInTheDocument();
    expect(screen.getByText(/6 720,00/)).toBeInTheDocument();
    expect(
      screen.getByText(/FCP Europe Small Caps dans .* PEA/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/SCPI Corum Origin dans .* Assurance-vie/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Ajoutez ou corrigez les achats/i),
    ).toBeInTheDocument();
  });

  it('clarifies when the after-tax latent gain estimate keeps non-estimable gains gross', () => {
    render(
      <UnrealizedGainLossCard
        breakdownRows={[]}
        currency="EUR"
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountId: 'account-crypto',
              accountName: 'Crypto',
              afterTaxGainCents: null,
              confidence: 'low',
              estimatedTaxCents: null,
              grossGainCents: 50000,
              missingInputs: ['missing_crypto_liquidation_basis'],
              notEstimableReason: 'insufficient_history',
              ruleId: null,
              ruleLabel: 'Crypto',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'not_estimable',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'Crypto',
              },
              warnings: ['Historique crypto incomplet.'],
            },
            {
              accountId: 'account-pea',
              accountName: 'PEA partiel',
              afterTaxGainCents: 200000,
              confidence: 'low',
              estimatedTaxCents: 50000,
              grossGainCents: 250000,
              missingInputs: ['missing_cost_basis'],
              notEstimableReason: null,
              ruleId: 'PFU_2026_CAPITAL_INCOME',
              ruleLabel: 'PEA',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'partial',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'PEA',
              },
              warnings: ['Prix de revient partiel.'],
            },
          ],
          afterTaxGainForEstimableAccountsCents: 200000,
          grossGainForNotEstimableAccountsCents: 50000,
          grossGainTotalCents: 300000,
          hasPartialOrNonEstimableAccounts: true,
        }}
        unrealizedGainLoss={{
          amount: '3000.00',
          costBasisTotal: '10000.00',
          currentValueTotal: '13000.00',
          excludedCashAccountNames: [],
          excludedCashValueTotal: '0.00',
          excludedUnmeasurablePositions: [],
          excludedUnmeasurablePositionsCount: 0,
          excludedUnmeasurableValueTotal: '0.00',
          rate: 0.3,
        }}
      />,
    );

    expect(screen.getByText('Estimation partielle')).toBeInTheDocument();
    expect(screen.getByText('2 500,00 €')).toBeInTheDocument();
    expect(screen.getByText('2 000,00 €')).toBeInTheDocument();
    expect(screen.getByText('500,00 €')).toBeInTheDocument();
    expect(screen.getByText(/bruts non estimables/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voir le détail' }));
    expect(screen.getByText('Détail de l’estimation')).toBeInTheDocument();
    expect(screen.getByText('Plus-value nette estimée')).toBeInTheDocument();
    expect(
      screen.getByText(
        /Le calcul donne un ordre de grandeur exploitable, mais il reste limité par l'historique incomplet des versements et des cessions/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Crypto')).toBeInTheDocument();
    expect(screen.getByText(/Plus-value brute conservée/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/Scénario : retrait total aujourd’hui/i).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Statut : non estimable/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/Fiabilité : basse/i).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Complétude des données fiscales : insuffisante/i)
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(
        /assiette globale crypto apr.s cessions ou conversions non reconstruite/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Données à compléter').length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getByText(
        'assiette globale du portefeuille crypto après cessions ou conversions',
      ),
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('link', { name: 'Modifier' })
        .some(
          (link) =>
            link.getAttribute('href') ===
            '/accounts/account-crypto#tax-history',
        ),
    ).toBe(true);
  });

  it('shows partial latent gain details when all gains remain estimable', () => {
    render(
      <UnrealizedGainLossCard
        breakdownRows={[]}
        currency="EUR"
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountId: 'account-av',
              accountName: 'Assurance-vie',
              afterTaxGainCents: 200000,
              calculationInputs: [
                { amountCents: 250000, label: 'Plus-value latente retenue' },
              ],
              confidence: 'medium',
              estimatedTaxCents: 50000,
              grossGainCents: 250000,
              missingInputs: ['missing_marginal_income_tax_rate'],
              notEstimableReason: null,
              ruleId: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
              ruleLabel: 'Assurance-vie',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'partial',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'Assurance-vie',
              },
              warnings: ['Taux marginal d’imposition non renseigné.'],
            },
          ],
          afterTaxGainForEstimableAccountsCents: 200000,
          grossGainForNotEstimableAccountsCents: 0,
          grossGainTotalCents: 250000,
          hasPartialOrNonEstimableAccounts: true,
        }}
        unrealizedGainLoss={{
          amount: '2500.00',
          costBasisTotal: '10000.00',
          currentValueTotal: '12500.00',
          excludedCashAccountNames: [],
          excludedCashValueTotal: '0.00',
          excludedUnmeasurablePositions: [],
          excludedUnmeasurablePositionsCount: 0,
          excludedUnmeasurableValueTotal: '0.00',
          rate: 0.25,
        }}
      />,
    );

    expect(screen.getByText('Estimation partielle')).toBeInTheDocument();
    expect(screen.getByText(/2.?000,00/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voir le détail' }));
    expect(screen.getByText('Estimations partielles')).toBeInTheDocument();
    expect(screen.getByText('Assurance-vie')).toBeInTheDocument();
    expect(
      screen.getAllByText(/Assurance-vie de plus de 8 ans/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Données utilisées')).toBeInTheDocument();
    expect(screen.getByText('Plus-value latente retenue')).toBeInTheDocument();
    expect(screen.getAllByText('2 500,00 €').length).toBeGreaterThan(1);
    expect(
      screen.queryByText('ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS'),
    ).toBeNull();
    expect(
      screen.getAllByRole('link', { name: /Impots.gouv - assurance-vie/i }),
    ).toHaveLength(2);
    expect(
      screen.getByText(/Plus-value après fiscalité estimée/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Taux marginal d.imposition non renseign/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Données à compléter')).toBeInTheDocument();
    expect(screen.getByText('taux marginal d’imposition')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Modifier' })).toHaveAttribute(
      'href',
      '/settings',
    );
  });

  it('warns when latent gain tax details show a rule outside the estimate date', () => {
    render(
      <UnrealizedGainLossCard
        breakdownRows={[]}
        currency="EUR"
        estimatedAt={new Date('2025-12-31T00:00:00.000Z')}
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountId: 'account-av',
              accountName: 'Assurance-vie',
              afterTaxGainCents: 200000,
              confidence: 'medium',
              estimatedTaxCents: 50000,
              grossGainCents: 250000,
              missingInputs: ['missing_marginal_income_tax_rate'],
              notEstimableReason: null,
              ruleId: 'ASSURANCE_VIE_DEFAULT_2026_AFTER_8_YEARS',
              ruleLabel: 'Assurance-vie',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'partial',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'Assurance-vie',
              },
              warnings: ['Taux marginal d’imposition non renseigné.'],
            },
          ],
          afterTaxGainForEstimableAccountsCents: 200000,
          grossGainForNotEstimableAccountsCents: 0,
          grossGainTotalCents: 250000,
          hasPartialOrNonEstimableAccounts: true,
        }}
        unrealizedGainLoss={{
          amount: '2500.00',
          costBasisTotal: '10000.00',
          currentValueTotal: '12500.00',
          excludedCashAccountNames: [],
          excludedCashValueTotal: '0.00',
          excludedUnmeasurablePositions: [],
          excludedUnmeasurablePositionsCount: 0,
          excludedUnmeasurableValueTotal: '0.00',
          rate: 0.25,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Voir le d.tail/i }));

    expect(
      screen.getByText(/Date d’estimation : 31\/12\/2025/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Attention : cette règle n’est pas effective à la date d’estimation.',
      ),
    ).toBeInTheDocument();
  });

  it('falls back to structured non-estimable reasons in latent gain details', () => {
    render(
      <UnrealizedGainLossCard
        breakdownRows={[]}
        currency="EUR"
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountId: 'account-per',
              accountName: 'PER',
              afterTaxGainCents: null,
              confidence: 'low',
              estimatedTaxCents: null,
              grossGainCents: 50000,
              missingInputs: [],
              notEstimableReason: 'unsupported_tax_case',
              ruleId: null,
              ruleLabel: 'PER',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'not_estimable',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'PER',
              },
              warnings: [],
            },
          ],
          afterTaxGainForEstimableAccountsCents: 200000,
          grossGainForNotEstimableAccountsCents: 50000,
          grossGainTotalCents: 300000,
          hasPartialOrNonEstimableAccounts: true,
        }}
        unrealizedGainLoss={{
          amount: '3000.00',
          costBasisTotal: '10000.00',
          currentValueTotal: '13000.00',
          excludedCashAccountNames: [],
          excludedCashValueTotal: '0.00',
          excludedUnmeasurablePositions: [],
          excludedUnmeasurablePositionsCount: 0,
          excludedUnmeasurableValueTotal: '0.00',
          rate: 0.3,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Voir pourquoi' }));

    expect(screen.getByText('PER')).toBeInTheDocument();
    expect(
      screen.getByText(/Cas fiscal non couvert par l.estimation actuelle/i),
    ).toBeInTheDocument();
  });

  it('does not warn when only cash is excluded from the calculation', () => {
    render(
      <UnrealizedGainLossCard
        breakdownRows={[]}
        currency="EUR"
        unrealizedGainLoss={{
          amount: null,
          costBasisTotal: '0.00',
          currentValueTotal: '0.00',
          excludedCashAccountNames: ['[Démo+] Types d’actifs'],
          excludedCashValueTotal: '800.00',
          excludedUnmeasurablePositions: [],
          excludedUnmeasurablePositionsCount: 0,
          excludedUnmeasurableValueTotal: '0.00',
          rate: null,
        }}
      />,
    );

    expect(screen.queryByText('Calcul partiel')).not.toBeInTheDocument();
  });

  it('renders an unavailable state without measurable held positions', () => {
    render(
      <UnrealizedGainLossCard
        breakdownRows={[]}
        currency="EUR"
        unrealizedGainLoss={null}
      />,
    );

    expect(screen.getByText('Non disponible')).toBeInTheDocument();
    expect(
      screen.getByText(/calculer leur plus-value latente/i),
    ).toBeInTheDocument();
  });

  it('renders a warning when every valued line is excluded', () => {
    render(
      <UnrealizedGainLossCard
        breakdownRows={[]}
        currency="EUR"
        unrealizedGainLoss={{
          amount: null,
          costBasisTotal: '0.00',
          currentValueTotal: '0.00',
          excludedCashAccountNames: ['[Démo] CTO'],
          excludedCashValueTotal: '-6666666636666.00',
          excludedUnmeasurablePositions: [
            {
              accountName: '[Démo+] PEA',
              positionLabel: 'FCP Europe Small Caps',
            },
          ],
          excludedUnmeasurablePositionsCount: 1,
          excludedUnmeasurableValueTotal: '4100.00',
          rate: null,
        }}
      />,
    );

    expect(screen.getByText('Non disponible')).toBeInTheDocument();
    expect(screen.getByText('Calcul partiel')).toBeInTheDocument();
    expect(screen.getByText(/1 position valoris.e/i)).toBeInTheDocument();
    expect(
      screen.getByText(/FCP Europe Small Caps dans .* PEA/),
    ).toBeInTheDocument();
  });

  it('summarizes excluded position locations when the list is long', () => {
    render(
      <UnrealizedGainLossCard
        breakdownRows={[]}
        currency="EUR"
        unrealizedGainLoss={{
          amount: '1101.00',
          costBasisTotal: '95000.00',
          currentValueTotal: '96101.00',
          excludedCashAccountNames: [],
          excludedCashValueTotal: '0.00',
          excludedUnmeasurablePositions: [
            { accountName: 'PEA', positionLabel: 'Position 1' },
            { accountName: 'CTO', positionLabel: 'Position 2' },
            { accountName: 'CTO', positionLabel: 'Position 3' },
            { accountName: 'Assurance-vie', positionLabel: 'Position 4' },
          ],
          excludedUnmeasurablePositionsCount: 4,
          excludedUnmeasurableValueTotal: '9000.00',
          rate: 1101 / 95000,
        }}
      />,
    );

    expect(
      screen.getByText(/Comptes concern.s : PEA, CTO et Assurance-vie\./),
    ).toBeInTheDocument();
  });
});
