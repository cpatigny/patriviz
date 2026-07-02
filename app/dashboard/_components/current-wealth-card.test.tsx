import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';

import { AfterTaxWealthCard, CurrentWealthCard } from './current-wealth-card';

describe('CurrentWealthCard', () => {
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

  it('renders the latest consolidated wealth value', () => {
    const currentWealth = {
      balanceValueTotal: '3000.00',
      cashBalance: '23456.78',
      positionValueTotal: '100000.00',
      supportValueTotal: '20000.00',
      totalValue: '123456.78',
      valuedAccountsCount: 3,
      valuedAt: new Date('2026-05-02T00:00:00.000Z'),
    };

    render(
      <>
        <CurrentWealthCard currency="EUR" currentWealth={currentWealth} />
        <AfterTaxWealthCard
          currency="EUR"
          currentWealth={currentWealth}
          taxEstimateSummary={{
            accountEstimates: [],
            estimatedAfterTaxValueForEstimableAccountsCents: 12000000,
            grossTotalValueCents: 12345678,
            grossValueForNotEstimableAccountsCents: 0,
            hasPartialOrNonEstimableAccounts: false,
          }}
        />
      </>,
    );

    expect(screen.getByText('Valeur du patrimoine')).toBeInTheDocument();
    expect(screen.getByText('123 456,78 €')).toBeInTheDocument();
    expect(
      screen.getByText('Patrimoine après fiscalité estimée'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Elles ne constituent pas un conseil fiscal/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText('120 000,00 €').length).toBeGreaterThan(0);
    fireEvent.click(
      screen.getByRole('button', { name: 'Détail du patrimoine' }),
    );
    expect(screen.getByText('Placements valorisés')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Aide : Placements valorisés'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('120 000,00 €').length).toBeGreaterThan(0);
    expect(screen.queryByText('Titres et supports')).not.toBeInTheDocument();
    expect(screen.queryByText('Supports valorisés')).not.toBeInTheDocument();
    expect(screen.getByText('Soldes bancaires')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Aide : Soldes bancaires'),
    ).toBeInTheDocument();
    expect(screen.getByText('3 000,00 €')).toBeInTheDocument();
    expect(screen.getByText('Liquidités d’investissement')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Aide : Liquidités d’investissement'),
    ).toBeInTheDocument();
    expect(screen.getByText('23 456,78 €')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Dernière valeur totale connue au 02/05/2026, calculée à partir des dernières valorisations et soldes saisis sur vos comptes.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('3 comptes valorisés')).not.toBeInTheDocument();
  });

  it('renders partial tax estimate wording when some accounts are not estimable', () => {
    render(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={{
          balanceValueTotal: '0.00',
          cashBalance: '0.00',
          positionValueTotal: '1000.00',
          supportValueTotal: '500.00',
          totalValue: '1500.00',
          valuedAccountsCount: 2,
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        }}
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountId: 'account-per',
              accountName: 'PER retraite',
              afterTaxValueCents: null,
              confidence: 'low',
              estimatedTaxCents: null,
              grossValueCents: 50000,
              missingInputs: ['missing_exit_mode', 'missing_tax_profile'],
              notEstimableReason: 'requires_tax_profile',
              ruleId: null,
              ruleLabel: 'Fiscalité dépendante du mode de sortie',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'not_estimable',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'Test',
              },
              taxableGainCents: null,
              warnings: [
                'Fiscalité dépendante du mode de sortie et du profil fiscal.',
              ],
            },
            {
              accountId: 'account-pee',
              accountName: 'PEE partiel',
              afterTaxValueCents: 90000,
              calculationInputs: [
                { amountCents: 80000, label: 'Versements disponibles retenus' },
              ],
              confidence: 'low',
              estimatedTaxCents: 10000,
              grossValueCents: 100000,
              missingInputs: ['missing_employee_savings_availability'],
              notEstimableReason: null,
              ruleId: 'EMPLOYEE_SAVINGS_CAPITAL_GAIN_2026',
              ruleLabel: 'PEE',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'partial',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'PEE',
              },
              taxableGainCents: 10000,
              warnings: ['Date de disponibilité manquante.'],
            },
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 90000,
          grossTotalValueCents: 150000,
          grossValueForNotEstimableAccountsCents: 50000,
          hasPartialOrNonEstimableAccounts: true,
        }}
      />,
    );

    expect(screen.getByText('Estimation partielle')).toBeInTheDocument();
    expect(screen.getByText('1 400,00 €')).toBeInTheDocument();
    expect(
      screen.getByText(/comptes non calculables conservés en brut/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Détail fiscal' }));
    expect(screen.getByText('Détail de l’estimation')).toBeInTheDocument();
    expect(screen.getByText('900,00 €')).toBeInTheDocument();
    expect(screen.getAllByText('500,00 €').length).toBeGreaterThan(0);
    expect(screen.getByText('PER retraite')).toBeInTheDocument();
    expect(screen.getByText(/Montant brut conservé/i)).toBeInTheDocument();
    expect(
      screen.getByText(/mode de sortie.*profil fiscal/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Données à compléter').length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText('mode de sortie')).toBeInTheDocument();
    expect(screen.getByText('profil fiscal du foyer')).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('link', { name: 'Modifier' })
        .some(
          (link) =>
            link.getAttribute('href') ===
            '/accounts/account-per#tax-assumptions',
        ),
    ).toBe(true);
  });

  it('shows public tax-rule metadata in partial estimate details', () => {
    render(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={{
          balanceValueTotal: '0.00',
          cashBalance: '0.00',
          positionValueTotal: '0.00',
          supportValueTotal: '1000.00',
          totalValue: '1000.00',
          valuedAccountsCount: 1,
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        }}
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountId: 'account-pee',
              accountName: 'PEE partiel',
              afterTaxValueCents: 90000,
              calculationInputs: [
                { amountCents: 80000, label: 'Versements disponibles retenus' },
              ],
              confidence: 'low',
              estimatedTaxCents: 10000,
              grossValueCents: 100000,
              missingInputs: ['missing_employee_savings_availability'],
              notEstimableReason: null,
              ruleId: 'EMPLOYEE_SAVINGS_CAPITAL_GAIN_2026',
              ruleLabel: 'PEE',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'partial',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'PEE',
              },
              taxableGainCents: 10000,
              warnings: ['Date de disponibilité manquante.'],
            },
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 90000,
          grossTotalValueCents: 100000,
          grossValueForNotEstimableAccountsCents: 0,
          hasPartialOrNonEstimableAccounts: true,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Détail fiscal' }));

    expect(
      screen.getAllByText(/PEE\/PERCO en capital/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Données utilisées')).toBeInTheDocument();
    expect(
      screen.getByText('Versements disponibles retenus'),
    ).toBeInTheDocument();
    expect(screen.getByText('800,00 €')).toBeInTheDocument();
    expect(
      screen.getByText(/Scénario : retrait total aujourd’hui/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Statut : partiel/i)).toBeInTheDocument();
    expect(screen.getByText(/Fiabilité : basse/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Complétude des données fiscales : partielle/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('EMPLOYEE_SAVINGS_CAPITAL_GAIN_2026')).toBeNull();
    expect(
      screen.getAllByRole('link', { name: /Service-Public - fiscalit/i }),
    ).toHaveLength(2);
  });

  it('warns when dashboard tax details show a rule outside the estimate date', () => {
    render(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={createCurrentWealthFixture()}
        estimatedAt={new Date('2025-12-31T00:00:00.000Z')}
        taxEstimateSummary={{
          accountEstimates: [
            createTaxEstimateFixture({
              afterTaxValueCents: 113720,
              estimatedTaxCents: 6280,
              missingInputs: ['missing_marginal_income_tax_rate'],
              notEstimableReason: null,
              ruleId: 'PER_CAPITAL_GAIN_2026',
              status: 'partial',
              taxableGainCents: 20000,
            }),
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 113720,
          grossTotalValueCents: 120000,
          grossValueForNotEstimableAccountsCents: 0,
          hasPartialOrNonEstimableAccounts: true,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /D.tail fiscal/i }));

    expect(
      screen.getByText(/Date d’estimation : 31\/12\/2025/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Attention : cette règle n’est pas effective à la date d’estimation.',
      ),
    ).toBeInTheDocument();
  });

  it('does not show missing exit mode when a PER still is not estimable after assumptions are set', () => {
    render(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={{
          balanceValueTotal: '0.00',
          cashBalance: '0.00',
          positionValueTotal: '0.00',
          supportValueTotal: '500.00',
          totalValue: '500.00',
          valuedAccountsCount: 1,
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        }}
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountId: 'account-per',
              accountName: 'PER retraite',
              afterTaxValueCents: null,
              confidence: 'low',
              estimatedTaxCents: null,
              grossValueCents: 50000,
              missingInputs: [],
              notEstimableReason: 'requires_tax_profile',
              ruleId: null,
              ruleLabel: 'Fiscalité dépendante du mode de sortie',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'not_estimable',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'Test',
              },
              taxableGainCents: null,
              warnings: [
                'Non estimable : la sortie en rente PER nécessite les paramètres réels de rente viagère, l’âge au premier versement et le régime fiscal des versements.',
              ],
            },
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 0,
          grossTotalValueCents: 50000,
          grossValueForNotEstimableAccountsCents: 50000,
          hasPartialOrNonEstimableAccounts: true,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Voir pourquoi' }));

    expect(screen.queryByText(/mode de sortie inconnu/i)).toBeNull();
    expect(
      screen.getByText(/sortie en rente PER nécessite les paramètres réels/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Modifier' })).toBeNull();
  });

  it('links PER annuity missing assumptions to the account tax assumptions section', () => {
    render(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={{
          balanceValueTotal: '0.00',
          cashBalance: '0.00',
          positionValueTotal: '0.00',
          supportValueTotal: '500.00',
          totalValue: '500.00',
          valuedAccountsCount: 1,
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        }}
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountId: 'account-per',
              accountName: 'PER retraite',
              afterTaxValueCents: null,
              confidence: 'low',
              estimatedTaxCents: null,
              grossValueCents: 50000,
              missingInputs: [
                'missing_per_annuity_type',
                'missing_per_annuity_start_age',
              ],
              notEstimableReason: 'requires_tax_profile',
              ruleId: null,
              ruleLabel: 'Fiscalité dépendante du mode de sortie',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'not_estimable',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'Test',
              },
              taxableGainCents: null,
              warnings: [
                'Non estimable : renseignez le type de rente PER et l’âge au premier versement.',
              ],
            },
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 0,
          grossTotalValueCents: 50000,
          grossValueForNotEstimableAccountsCents: 50000,
          hasPartialOrNonEstimableAccounts: true,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Voir pourquoi' }));

    expect(
      screen.getByText(/type de rente PER.*âge au premier versement/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Modifier' })).toHaveAttribute(
      'href',
      '/accounts/account-per#tax-assumptions',
    );
  });

  it('does not render zero non-estimable gross detail for partial estimates', () => {
    render(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={{
          balanceValueTotal: '0.00',
          cashBalance: '0.00',
          positionValueTotal: '0.00',
          supportValueTotal: '1200.00',
          totalValue: '1200.00',
          valuedAccountsCount: 1,
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        }}
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountId: 'account-per',
              accountName: 'PER retraite',
              afterTaxValueCents: 113720,
              confidence: 'low',
              estimatedTaxCents: 6280,
              grossValueCents: 120000,
              missingInputs: ['missing_marginal_income_tax_rate'],
              notEstimableReason: null,
              ruleId: 'PER_CAPITAL_GAIN_2026',
              ruleLabel: 'PER',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'partial',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'PER',
              },
              taxableGainCents: 20000,
              warnings: ['Estimation partielle.'],
            },
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 113720,
          grossTotalValueCents: 120000,
          grossValueForNotEstimableAccountsCents: 0,
          hasPartialOrNonEstimableAccounts: true,
        }}
      />,
    );

    expect(screen.getByText('Estimation partielle')).toBeInTheDocument();
    expect(screen.getByText('1 137,20 €')).toBeInTheDocument();
    expect(
      screen.getByText(/fiscalité estimée sur les comptes calculables/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/bruts non estimables/i)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Voir pourquoi' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Détail fiscal' }));
    expect(screen.getByText('Estimations partielles')).toBeInTheDocument();
    expect(screen.getByText('PER retraite')).toBeInTheDocument();
    expect(
      screen.getAllByText(/Patrimoine après fiscalité estimée/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Données à compléter')).toHaveClass(
      'text-amber-900',
      'dark:text-amber-50',
    );
    expect(
      screen.getByText(/taux marginal d.imposition non renseign/i),
    ).toBeInTheDocument();
    expect(screen.getByText('taux marginal d’imposition')).toBeInTheDocument();
  });

  it('renders every useful dashboard completion action for multiple missing tax inputs', () => {
    render(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={createCurrentWealthFixture()}
        taxEstimateSummary={{
          accountEstimates: [
            createTaxEstimateFixture({
              missingInputs: [
                'missing_exit_mode',
                'missing_marginal_income_tax_rate',
                'missing_cost_basis',
              ],
              warnings: ['Données fiscales incomplètes.'],
            }),
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 0,
          grossTotalValueCents: 120000,
          grossValueForNotEstimableAccountsCents: 120000,
          hasPartialOrNonEstimableAccounts: true,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Voir pourquoi' }));

    expect(screen.getByRole('link', { name: 'Compte' })).toHaveAttribute(
      'href',
      '/accounts/account-per#tax-assumptions',
    );
    expect(screen.getByRole('link', { name: 'Profil fiscal' })).toHaveAttribute(
      'href',
      '/settings',
    );
    expect(
      screen.getByRole('link', { name: 'Historique fiscal' }),
    ).toHaveAttribute('href', '/accounts/account-per#tax-history');
  });

  it('distinguishes missing, capital, and annuity PER tax states in dashboard wording', () => {
    const { rerender } = render(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={createCurrentWealthFixture()}
        taxEstimateSummary={{
          accountEstimates: [
            createTaxEstimateFixture({
              afterTaxValueCents: null,
              missingInputs: ['missing_exit_mode', 'missing_tax_profile'],
              warnings: ['Renseignez le mode de sortie prévu du PER.'],
            }),
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 0,
          grossTotalValueCents: 120000,
          grossValueForNotEstimableAccountsCents: 120000,
          hasPartialOrNonEstimableAccounts: true,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Voir pourquoi' }));
    expect(
      screen.getByText(/mode de sortie.*profil fiscal/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Modifier' })).toHaveAttribute(
      'href',
      '/accounts/account-per#tax-assumptions',
    );

    rerender(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={createCurrentWealthFixture()}
        taxEstimateSummary={{
          accountEstimates: [
            createTaxEstimateFixture({
              afterTaxValueCents: 113720,
              confidence: 'low',
              estimatedTaxCents: 6280,
              grossValueCents: 120000,
              missingInputs: ['missing_marginal_income_tax_rate'],
              notEstimableReason: null,
              ruleId: 'PER_CAPITAL_GAIN_2026',
              status: 'partial',
              taxableGainCents: 20000,
              warnings: [
                'Estimation partielle : renseignez le taux marginal d’imposition estimé du foyer.',
              ],
            }),
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 113720,
          grossTotalValueCents: 120000,
          grossValueForNotEstimableAccountsCents: 0,
          hasPartialOrNonEstimableAccounts: true,
        }}
      />,
    );

    expect(screen.getByText('1 137,20 €')).toBeInTheDocument();
    expect(screen.queryByText(/bruts non estimables/i)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Voir pourquoi' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Détail fiscal' }));
    expect(
      screen.getByText(/taux marginal d.imposition non renseign/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Modifier' })).toHaveAttribute(
      'href',
      '/settings',
    );

    rerender(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={createCurrentWealthFixture()}
        taxEstimateSummary={{
          accountEstimates: [
            createTaxEstimateFixture({
              afterTaxValueCents: null,
              missingInputs: [],
              warnings: [
                'Non estimable : ce mode de sortie PER nécessite des règles de sortie plus précises.',
              ],
            }),
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 0,
          grossTotalValueCents: 120000,
          grossValueForNotEstimableAccountsCents: 120000,
          hasPartialOrNonEstimableAccounts: true,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Voir pourquoi' }));
    expect(
      screen.getByText(/mode de sortie PER nécessite des règles de sortie/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Modifier' })).toBeNull();
  });

  it('does not list PEL or CEL opening-regime reasons as non-estimable', () => {
    render(
      <AfterTaxWealthCard
        currency="EUR"
        currentWealth={{
          balanceValueTotal: '1200.00',
          cashBalance: '0.00',
          positionValueTotal: '0.00',
          supportValueTotal: '0.00',
          totalValue: '1200.00',
          valuedAccountsCount: 1,
          valuedAt: new Date('2026-05-02T00:00:00.000Z'),
        }}
        taxEstimateSummary={{
          accountEstimates: [
            {
              accountName: 'PEL',
              afterTaxValueCents: 116280,
              confidence: 'medium',
              estimatedTaxCents: 3720,
              grossValueCents: 120000,
              missingInputs: [],
              notEstimableReason: null,
              ruleId: 'HOUSING_SAVINGS_IR_EXEMPT_2026',
              ruleLabel: 'PEL',
              scenario: 'FULL_LIQUIDATION_TODAY',
              status: 'estimated',
              taxExplanation: {
                description: 'Fiscalité de test.',
                title: 'PEL',
              },
              taxableGainCents: 20000,
              warnings: [],
            },
          ],
          estimatedAfterTaxValueForEstimableAccountsCents: 116280,
          grossTotalValueCents: 120000,
          grossValueForNotEstimableAccountsCents: 0,
          hasPartialOrNonEstimableAccounts: false,
        }}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Voir pourquoi' })).toBeNull();
    expect(
      screen.queryByText(/régime du plan dépendant/i),
    ).not.toBeInTheDocument();
  });

  it('renders an empty state without a current wealth value', () => {
    render(<CurrentWealthCard currency="EUR" currentWealth={null} />);

    expect(screen.getByText('Aucune valorisation')).toBeInTheDocument();
    expect(screen.getByText('Valoriser un compte')).toBeInTheDocument();
  });

  it('renders compact strip cells without secondary detail triggers', () => {
    const currentWealth = createCurrentWealthFixture();

    render(
      <>
        <CurrentWealthCard
          currency="EUR"
          currentWealth={currentWealth}
          presentation="strip"
        />
        <AfterTaxWealthCard
          currency="EUR"
          currentWealth={currentWealth}
          presentation="strip"
          taxEstimateSummary={{
            accountEstimates: [createTaxEstimateFixture()],
            estimatedAfterTaxValueForEstimableAccountsCents: 120000,
            grossTotalValueCents: 120000,
            grossValueForNotEstimableAccountsCents: 0,
            hasPartialOrNonEstimableAccounts: true,
          }}
        />
      </>,
    );

    expect(screen.getByText('Valeur du patrimoine')).toBeInTheDocument();
    expect(screen.getAllByText('1 200,00 €')).toHaveLength(2);
    expect(
      screen.getByText('Patrimoine après fiscalité estimée'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Montant brut, avant fiscalité.')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Détail du patrimoine' }),
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Détail fiscal' })).toBeNull();
  });
});

function createCurrentWealthFixture() {
  return {
    balanceValueTotal: '0.00',
    cashBalance: '0.00',
    positionValueTotal: '0.00',
    supportValueTotal: '1200.00',
    totalValue: '1200.00',
    valuedAccountsCount: 1,
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  };
}

function createTaxEstimateFixture(
  overrides: Partial<
    NonNullable<
      React.ComponentProps<typeof AfterTaxWealthCard>['taxEstimateSummary']
    >['accountEstimates'][number]
  > = {},
) {
  return {
    accountId: 'account-per',
    accountName: 'PER retraite',
    afterTaxValueCents: null,
    confidence: 'low',
    estimatedTaxCents: null,
    grossValueCents: 120000,
    missingInputs: [],
    notEstimableReason: 'requires_tax_profile',
    ruleId: null,
    ruleLabel: 'PER',
    scenario: 'FULL_LIQUIDATION_TODAY',
    status: 'not_estimable',
    taxExplanation: {
      description: 'Fiscalité de test.',
      title: 'PER',
    },
    taxableGainCents: null,
    warnings: ['Non estimable.'],
    ...overrides,
  } satisfies NonNullable<
    React.ComponentProps<typeof AfterTaxWealthCard>['taxEstimateSummary']
  >['accountEstimates'][number];
}
