import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioUnrealizedGainTaxEstimate } from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import type {
  PortfolioAccountDetail,
  PortfolioAccountValuationTimelinePoint,
} from '@/lib/types/portfolio';

import type { AccountSummaryCards as AccountSummaryCardsComponent } from './account-summary-cards';

let AccountSummaryCards: typeof AccountSummaryCardsComponent;

jest.mock('next/navigation', () => ({
  usePathname: () => '/accounts/account-1',
  useSearchParams: () => new URLSearchParams('tab=transactions&opPage=2'),
}));

describe('AccountSummaryCards', () => {
  beforeAll(async () => {
    ({ AccountSummaryCards } = await import('./account-summary-cards'));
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

  it('uses balance wording for bank-savings accounts', () => {
    render(
      <AccountSummaryCards
        account={{
          ...accountFixture,
          kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
          name: 'Livret A',
        }}
        accountCashBalance="1200.00"
        accountUnrealizedGainLoss={null}
        accountUnrealizedGainTaxEstimate={null}
        estimatedAt={estimateDateFixture}
        latestAccountValuation={{
          ...accountValuationFixture,
          cashBalance: '1200.00',
          totalValue: '1000.00',
        }}
      />,
    );

    expect(screen.getByText('Dernier solde relevé')).toBeInTheDocument();
    expect(screen.getByText('Solde relevé au 02/05/2026.')).toBeInTheDocument();
    expect(
      screen.getByText(
        /Les mouvements saisis aident à suivre les versements, retraits et intérêts/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Mouvements à rapprocher'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Écart avec le solde relevé/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Solde estimé par opérations'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Plus-value latente')).not.toBeInTheDocument();
    expect(screen.queryByText('Liquidités')).not.toBeInTheDocument();
    expect(screen.queryByText(/en supports et/i)).not.toBeInTheDocument();
    expect(screen.getAllByTestId('account-summary-metric')).toHaveLength(1);
    expect(
      screen.queryByTestId('account-summary-placeholder'),
    ).not.toBeInTheDocument();
  });

  it('does not warn on bank-savings accounts without operation tracking', () => {
    render(
      <AccountSummaryCards
        account={{
          ...accountFixture,
          kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
          name: 'Livret A',
        }}
        accountCashBalance="0.00"
        accountUnrealizedGainLoss={null}
        accountUnrealizedGainTaxEstimate={null}
        estimatedAt={estimateDateFixture}
        latestAccountValuation={{
          ...accountValuationFixture,
          cashBalance: '0.00',
          totalValue: '1000.00',
        }}
      />,
    );

    expect(screen.getByText('Dernier solde relevé')).toBeInTheDocument();
    expect(
      screen.queryByText('Mouvements à rapprocher'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Les mouvements servent à expliquer l’évolution/i),
    ).toBeInTheDocument();
  });

  it('keeps position and cash wording for investment accounts', () => {
    render(
      <AccountSummaryCards
        account={accountFixture}
        accountCashBalance="200.00"
        accountUnrealizedGainLoss={accountUnrealizedGainLossFixture}
        accountUnrealizedGainTaxEstimate={
          accountUnrealizedGainTaxEstimateFixture
        }
        estimatedAt={estimateDateFixture}
        latestAccountValuation={accountValuationFixture}
        taxLots={taxLotsFixture}
      />,
    );

    expect(screen.getByText('Liquidités')).toBeInTheDocument();
    expect(screen.getByText('Dernière valorisation')).toBeInTheDocument();
    expect(screen.getByText(/1 000,00 € en supports/i)).toBeInTheDocument();
    expect(screen.queryByText('Valeur nette estimée')).not.toBeInTheDocument();
    expect(screen.getByText('Plus-value nette estimée')).toBeInTheDocument();
    expect(screen.getByText('Plus-value latente')).toBeInTheDocument();
    expect(screen.getByText('500,00 €')).toHaveClass('text-emerald-300');
    expect(screen.getByText('+71,4 %')).toBeInTheDocument();
    expect(screen.getByText('400,00 €')).toBeInTheDocument();
    expect(screen.queryByText(/règle appliquée/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText('Estimation hors cas particuliers.'),
    ).not.toBeInTheDocument();
    const taxDetailsButtons = screen.getAllByRole('button', {
      name: 'Voir le détail fiscal',
    });

    expect(taxDetailsButtons).toHaveLength(1);
    fireEvent.click(taxDetailsButtons[0]!);
    expect(
      screen.getByText(/après 5 ans, les gains du pea sont estimés exonérés/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Scénario : retrait total aujourd’hui/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Méthode de calcul')).toBeInTheDocument();
    expect(
      screen.getByText(/Date d’estimation : 10\/05\/2026/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Montant brut retenu')).toBeInTheDocument();
    expect(screen.getByText('Gain taxable estimé')).toBeInTheDocument();
    expect(screen.getByText('Fiscalité estimée')).toBeInTheDocument();
    expect(screen.getByText('Données utilisées')).toBeInTheDocument();
    expect(screen.getByText('Paramètres fiscaux')).toBeInTheDocument();
    expect(screen.getByText('Taux forfaitaire total')).toBeInTheDocument();
    expect(screen.getByText('31,4 %')).toBeInTheDocument();
    expect(
      screen.getByText(/Complétude des données fiscales/i),
    ).toHaveTextContent(/complète/i);
    expect(
      screen.getByText(/PFU 2026 sur revenus et plus-values mobilières/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/PFU_2026_CAPITAL_INCOME/i),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/2 éléments d’historique fiscal disponibles/i),
    ).toHaveTextContent(/prix de revient/i);
    expect(
      screen.getByText(/2 éléments d’historique fiscal disponibles/i),
    ).toHaveTextContent(/produits taxables/i);
    expect(
      screen.getByText(/Données fiscales utilisées pour l’estimation/i),
    ).toHaveTextContent(/2 éléments d’historique fiscal disponibles/i);
    expect(screen.getByText('Données fiscales utilisées')).toBeInTheDocument();
    expect(
      screen.getByText(/Prix de revient de titres · titres · 18\/12\/2025/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Produits taxables · unités de compte · 31\/01\/2026/i),
    ).toBeInTheDocument();
    expect(screen.getByText('800,00 €')).toBeInTheDocument();
    expect(screen.getByText('120,00 €')).toBeInTheDocument();
    expect(screen.getByText(/depuis le 01\/01\/2026/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /valeurs mobili/i }),
    ).toHaveAttribute(
      'href',
      'https://www.impots.gouv.fr/particulier/questions/jai-des-valeurs-mobilieres-comment-sont-elles-imposees',
    );
    expect(screen.getAllByText('11/05/2026').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Valeur retenue').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Prix de revient').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('account-summary-metric')).toHaveLength(3);
    expect(
      screen.queryByTestId('account-summary-placeholder'),
    ).not.toBeInTheDocument();
  });

  it('hides the cash KPI for amount-based wrapper accounts', () => {
    render(
      <AccountSummaryCards
        account={{
          ...accountFixture,
          kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
          name: 'Assurance vie',
        }}
        accountCashBalance="200.00"
        accountUnrealizedGainLoss={accountUnrealizedGainLossFixture}
        accountUnrealizedGainTaxEstimate={null}
        estimatedAt={estimateDateFixture}
        latestAccountValuation={accountValuationFixture}
      />,
    );

    expect(screen.getByText('Dernière valorisation')).toBeInTheDocument();
    expect(screen.getByText(/1 000,00 € en supports/i)).toBeInTheDocument();
    expect(screen.getByText('Plus-value latente')).toBeInTheDocument();
    expect(screen.queryByText('Liquidités')).not.toBeInTheDocument();
    expect(screen.queryByText(/en liquidités/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Solde déduit des opérations/i),
    ).not.toBeInTheDocument();
    expect(screen.getAllByTestId('account-summary-metric')).toHaveLength(2);
  });

  it('keeps the negative cash warning attached to the cash metric', () => {
    render(
      <AccountSummaryCards
        account={accountFixture}
        accountCashBalance="-20.00"
        accountUnrealizedGainLoss={accountUnrealizedGainLossFixture}
        accountUnrealizedGainTaxEstimate={null}
        estimatedAt={estimateDateFixture}
        latestAccountValuation={accountValuationFixture}
      />,
    );

    const cashMetric = screen
      .getByText('Liquidités')
      .closest('[data-testid="account-summary-metric"]');

    expect(cashMetric).toHaveTextContent('Liquidités négatives');
  });

  it('uses the dashboard positive and negative colors for latent gains', () => {
    const { rerender } = render(
      <AccountSummaryCards
        account={accountFixture}
        accountCashBalance="200.00"
        accountUnrealizedGainLoss={accountUnrealizedGainLossFixture}
        accountUnrealizedGainTaxEstimate={null}
        estimatedAt={estimateDateFixture}
        latestAccountValuation={accountValuationFixture}
      />,
    );

    expect(screen.getByText('500,00 €')).toHaveClass('text-emerald-300');

    rerender(
      <AccountSummaryCards
        account={accountFixture}
        accountCashBalance="200.00"
        accountUnrealizedGainLoss={{
          ...accountUnrealizedGainLossFixture,
          amount: '-250.00',
          currentValueTotal: '450.00',
          rate: -250 / 700,
        }}
        accountUnrealizedGainTaxEstimate={null}
        estimatedAt={estimateDateFixture}
        latestAccountValuation={accountValuationFixture}
      />,
    );

    expect(screen.getByText('-250,00 €')).toHaveClass('text-red-300');
  });

  it('shows non-estimable tax status when the estimate has no after-tax value', () => {
    render(
      <AccountSummaryCards
        account={{
          ...accountFixture,
          kind: PORTFOLIO_ACCOUNT_KINDS.per,
          name: 'PER',
        }}
        accountCashBalance="0.00"
        accountUnrealizedGainLoss={accountUnrealizedGainLossFixture}
        accountUnrealizedGainTaxEstimate={{
          ...accountUnrealizedGainTaxEstimateFixture,
          afterTaxGainCents: null,
          estimatedTaxCents: null,
          missingInputs: ['missing_exit_mode'],
          notEstimableReason: 'requires_tax_profile',
          status: 'not_estimable',
          warnings: ['Non estimable : renseignez le mode de sortie prévu.'],
        }}
        estimatedAt={estimateDateFixture}
        latestAccountValuation={accountValuationFixture}
      />,
    );

    expect(screen.getAllByText('Non estimable').length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/renseignez le mode de sortie prévu/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Modifier' })).toHaveLength(1);
    expect(
      screen.getAllByRole('link', { name: 'Modifier' })[0],
    ).toHaveAttribute(
      'href',
      '/accounts/account-1?tab=fiscal&opPage=2#tax-assumptions',
    );
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Voir le détail fiscal' })[0]!,
    );
    expect(
      screen.getByText(/Données à compléter/i).closest('div'),
    ).toHaveTextContent(/mode de sortie/i);
    expect(
      screen
        .getByText(/Données à compléter/i)
        .closest('div')
        ?.querySelector(
          'a[href="/accounts/account-1?tab=fiscal&opPage=2#tax-assumptions"]',
        )?.textContent,
    ).toBe('Modifier');
  });

  it('uses support wording in valuation summaries for amount-based wrappers', () => {
    render(
      <AccountSummaryCards
        account={{
          ...accountFixture,
          kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
          name: 'Assurance-vie',
        }}
        accountCashBalance="200.00"
        accountUnrealizedGainLoss={accountUnrealizedGainLossFixture}
        accountUnrealizedGainTaxEstimate={
          accountUnrealizedGainTaxEstimateFixture
        }
        estimatedAt={estimateDateFixture}
        latestAccountValuation={accountValuationFixture}
      />,
    );

    expect(screen.getByText(/1 000,00 € en supports/i)).toBeInTheDocument();
  });
});

const estimateDateFixture = new Date('2026-05-10T00:00:00.000Z');

const accountFixture: PortfolioAccountDetail = {
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  currency: 'EUR',
  id: 'account-1',
  institution: 'Banque',
  isArchived: false,
  perContributionDeductibility: null,
  taxExitMode: null,
  kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  name: 'PEA',
  openedAt: new Date('2021-04-12T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const accountValuationFixture: PortfolioAccountValuationTimelinePoint = {
  cashBalance: '200.00',
  positionValueTotal: '1000.00',
  positions: [],
  totalValue: '1200.00',
  valuationCoverage: {
    isComplete: true,
    totalPositionsCount: 1,
    valuedPositionsCount: 1,
  },
  valuedAt: new Date('2026-05-02T00:00:00.000Z'),
};

const taxLotsFixture = [
  {
    acquiredAt: new Date('2025-12-18T00:00:00.000Z'),
    amount: '800.00',
    availableAt: null,
    costBasisAmount: '800.00',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    disposedAt: null,
    feeAmount: '4.00',
    id: 'tax-lot-1',
    kind: 'SECURITY_ACQUISITION',
    notes: 'Lot test',
    portfolioAccountId: 'account-1',
    portfolioPositionId: 'position-1',
    productType: 'SECURITY',
    quantity: '4.00000000',
    socialContributionsPaidAmount: null,
    sourceImportRowId: null,
    sourceTransactionId: null,
    taxableProductAmount: null,
    taxRegime: 'CAPITAL_GAINS',
    unitPrice: '200.00000000',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  },
  {
    acquiredAt: new Date('2026-01-31T00:00:00.000Z'),
    amount: '120.00',
    availableAt: null,
    costBasisAmount: null,
    createdAt: new Date('2026-01-31T00:00:00.000Z'),
    currency: 'EUR',
    disposedAt: null,
    feeAmount: null,
    id: 'tax-lot-2',
    kind: 'LIFE_INSURANCE_PRODUCT',
    notes: 'Produit test',
    portfolioAccountId: 'account-1',
    portfolioPositionId: 'position-2',
    productType: 'UNIT_LINKED',
    quantity: null,
    socialContributionsPaidAmount: null,
    sourceImportRowId: null,
    sourceTransactionId: null,
    taxableProductAmount: '120.00',
    taxRegime: 'LIFE_INSURANCE_POST_2017',
    unitPrice: null,
    updatedAt: new Date('2026-01-31T00:00:00.000Z'),
  },
] as const;

const accountUnrealizedGainLossFixture = {
  amount: '500.00',
  costBasisTotal: '700.00',
  currentValueTotal: '1200.00',
  excludedCashAccountNames: [],
  excludedCashValueTotal: '0.00',
  excludedUnmeasurablePositions: [],
  excludedUnmeasurablePositionsCount: 0,
  excludedUnmeasurableValueTotal: '0.00',
  rate: 500 / 700,
};

const accountUnrealizedGainTaxEstimateFixture: PortfolioUnrealizedGainTaxEstimate =
  {
    afterTaxGainCents: 40000,
    calculationInputs: [
      {
        amountCents: 120000,
        label: 'Valeur retenue des supports',
      },
      { amountCents: 70000, label: 'Prix de revient retenu' },
    ],
    confidence: 'medium',
    estimatedTaxCents: 10000,
    grossGainCents: 50000,
    missingInputs: [],
    notEstimableReason: null,
    ruleId: 'PFU_2026_CAPITAL_INCOME',
    ruleLabel: 'PEA',
    scenario: 'FULL_LIQUIDATION_TODAY',
    status: 'estimated',
    taxExplanation: {
      description:
        'Après 5 ans, les gains du PEA sont estimés exonérés d’impôt sur le revenu mais restent soumis aux prélèvements sociaux.',
      title: 'PEA',
    },
    warnings: [],
  };
