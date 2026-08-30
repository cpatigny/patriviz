import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { getPortfolioAccountBehavior } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountDetail,
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';
import type { AccountHeaderActionsSection as AccountHeaderActionsSectionComponent } from './account-header-actions-section';
import type { getAccountDetailFaqItems as GetAccountDetailFaqItems } from './account-detail-faq-section';
import type { AccountOnboardingCard as AccountOnboardingCardComponent } from './account-onboarding-card';
import type { AccountSummaryCards as AccountSummaryCardsComponent } from './account-summary-cards';

import { supportsAccountFiscalCard } from '../_tax/account-fiscal-support';
import { isAccountOnboardingPending } from './account-onboarding-state';

let AccountHeaderActionsSection: typeof AccountHeaderActionsSectionComponent;
let getAccountDetailFaqItems: typeof GetAccountDetailFaqItems;
let AccountOnboardingCard: typeof AccountOnboardingCardComponent;
let AccountSummaryCards: typeof AccountSummaryCardsComponent;

const loadAccountHeaderActionsServerDataMock =
  jest.fn<() => Promise<unknown>>();

jest.mock('../_services/account-detail-server-data', () => ({
  loadAccountHeaderActionsServerData: () =>
    loadAccountHeaderActionsServerDataMock(),
}));

jest.mock('../../archive-portfolio-account-button', () => ({
  ArchivePortfolioAccountButton: () => <button>Archiver</button>,
}));

jest.mock('../../delete-portfolio-account-button', () => ({
  DeletePortfolioAccountButton: () => <button>Supprimer</button>,
  DeletePortfolioAccountLinkedDataWarning: () => null,
}));

jest.mock('../../edit-portfolio-account-dialog', () => ({
  EditPortfolioAccountDialog: () => <button>Modifier le compte</button>,
}));

jest.mock('../../restore-portfolio-account-button', () => ({
  RestorePortfolioAccountButton: () => <button>Restaurer</button>,
}));

jest.mock('./add-portfolio-position-dialog', () => ({
  AddPortfolioPositionDialog: ({
    accountKind,
    positionLimitReached,
  }: {
    accountKind: string;
    positionLimitReached?: boolean;
  }) => (
    <button data-position-limit-reached={String(positionLimitReached ?? false)}>
      {accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto
        ? 'Ajouter un actif'
        : 'Ajouter un support'}
    </button>
  ),
}));

jest.mock('./add-portfolio-transaction-dialog', () => ({
  AddPortfolioTransactionDialog: ({
    triggerLabel,
  }: {
    triggerLabel: string;
  }) => <button>{triggerLabel}</button>,
}));

jest.mock('./add-portfolio-valuation-dialog', () => ({
  AddPortfolioValuationDialog: ({ triggerLabel }: { triggerLabel: string }) => (
    <button>{triggerLabel}</button>
  ),
}));

jest.mock('./portfolio-import-dialog', () => ({
  PortfolioImportDialog: ({
    triggerLabel = 'Importer',
  }: {
    triggerLabel?: string;
  }) => <button>{triggerLabel}</button>,
}));

const VISUAL_CONTRACT_CASES = [
  {
    actionLabel: 'Ajouter un support',
    family: 'position',
    faqQuestions: [
      'Quel montant Patriviz affiche-t-il pour ce compte ?',
      'À quoi sert une position initiale ?',
      'Pourquoi un achat ne suffit pas à connaître la valeur actuelle ?',
      'À quoi servent les opérations ?',
      'Je commence avec un portefeuille déjà existant : que saisir ?',
    ],
    fiscal: true,
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    summaryLabel: 'Dernière valorisation',
  },
  {
    actionLabel: 'Ajouter un support',
    family: 'support',
    faqQuestions: [
      'Quel montant Patriviz affiche-t-il pour ce compte ?',
      'Pourquoi ajouter des supports ?',
      'À quoi sert une position initiale ?',
      'Pourquoi une opération ne met pas à jour la valeur affichée ?',
      'Quand ajouter une valorisation ?',
      'Je commence avec un compte déjà existant : que saisir ?',
    ],
    fiscal: true,
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    summaryLabel: 'Dernière valorisation',
  },
  {
    actionLabel: 'Ajouter le solde relevé',
    family: 'balance',
    faqQuestions: [
      'Quel montant Patriviz affiche-t-il pour ce compte ?',
      'Pourquoi mon versement ne change pas le solde affiché ?',
      'À quoi sert le solde initial ?',
      'Quand ajouter un solde relevé ?',
      'Pourquoi mes mouvements ne correspondent pas au solde relevé ?',
    ],
    fiscal: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
    summaryLabel: 'Dernier solde relevé',
  },
  {
    actionLabel: 'Ajouter la valeur du compte',
    family: 'balance',
    faqQuestions: [
      'Quel montant Patriviz affiche-t-il pour ce compte ?',
      'À quoi sert la valeur actuelle ?',
      'Quand mettre à jour la valeur actuelle ?',
      'À quoi servent les mouvements ?',
    ],
    fiscal: false,
    kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
    summaryLabel: 'Valeur actuelle suivie',
  },
] as const;

describe('account detail visual contract', () => {
  beforeAll(async () => {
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

    ({ AccountHeaderActionsSection } =
      await import('./account-header-actions-section'));
    ({ getAccountDetailFaqItems } =
      await import('./account-detail-faq-section'));
    ({ AccountOnboardingCard } = await import('./account-onboarding-card'));
    ({ AccountSummaryCards } = await import('./account-summary-cards'));
  });

  beforeEach(() => {
    loadAccountHeaderActionsServerDataMock.mockResolvedValue({
      earliestHistoricalDataDate: null,
      hasAnyTransactions: false,
      hasAnyValuationSnapshots: false,
      positionShells: [],
    });
  });

  it.each(VISUAL_CONTRACT_CASES)(
    '$kind keeps its $family labels, eligible action, fiscal support, and FAQ question',
    async ({
      actionLabel,
      family,
      faqQuestions,
      fiscal,
      kind,
      summaryLabel,
    }) => {
      expect(getPortfolioAccountBehavior(kind).presentationFamily).toBe(family);
      expect(supportsAccountFiscalCard(kind)).toBe(fiscal);
      expect(
        getAccountDetailFaqItems(kind).map((item) => item.question),
      ).toEqual(faqQuestions);

      const summary = renderAccountSummary(kind);
      expect(screen.getByText(summaryLabel)).toBeVisible();
      summary.unmount();

      const onboarding = render(
        <AccountOnboardingCard
          accountId="account-1"
          accountKind={kind}
          hasAnyValuationSnapshots={false}
          hasTermDepositContract
          positions={getOnboardingPositions(kind)}
          readOnly={false}
        />,
      );
      expect(screen.getByRole('button', { name: actionLabel })).toBeVisible();
      onboarding.unmount();
    },
  );

  it('keeps active and archived account actions eligible in their current states', async () => {
    const active = render(
      await AccountHeaderActionsSection({
        account: createAccount(PORTFOLIO_ACCOUNT_KINDS.pea),
        accountDeletionBlockingDataCountPromise: Promise.resolve(0),
        accountDetailDataPromises: {} as never,
        canUsePortfolioImports: true,
        currentPlan: 'FREE',
      }),
    );

    expect(getRenderedActionNames()).toEqual([
      'Importer',
      'Modifier le compte',
      'Archiver',
    ]);
    active.unmount();

    render(
      await AccountHeaderActionsSection({
        account: createAccount(PORTFOLIO_ACCOUNT_KINDS.pea, {
          isArchived: true,
        }),
        accountDeletionBlockingDataCountPromise: Promise.resolve(0),
        accountDetailDataPromises: {} as never,
        canUsePortfolioImports: true,
        currentPlan: 'FREE',
      }),
    );

    expect(getRenderedActionNames()).toEqual(['Restaurer', 'Supprimer']);
  });

  it('suppresses the routine negative-cash warning while onboarding is pending', () => {
    const onboardingPosition = createPosition();

    expect(
      isAccountOnboardingPending({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        hasAnyValuationSnapshots: false,
        positions: [onboardingPosition],
        readOnly: false,
      }),
    ).toBe(true);

    render(
      <>
        <AccountOnboardingCard
          accountId="account-1"
          accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
          hasAnyValuationSnapshots={false}
          positions={[onboardingPosition]}
          readOnly={false}
        />
        <AccountSummaryCards
          account={createAccount(PORTFOLIO_ACCOUNT_KINDS.pea)}
          accountCashBalance="-100.00"
          accountUnrealizedGainLoss={null}
          accountUnrealizedGainTaxEstimate={null}
          estimatedAt={new Date('2026-05-10T00:00:00.000Z')}
          latestAccountValuation={createLatestValuation()}
          onboardingPending
        />
      </>,
    );

    expect(screen.getByText('Configurer ce PEA')).toBeVisible();
    expect(screen.queryByText('Liquidités négatives')).not.toBeInTheDocument();
  });

  it('keeps the routine negative-cash warning visible after onboarding', () => {
    render(
      <AccountSummaryCards
        account={createAccount(PORTFOLIO_ACCOUNT_KINDS.pea)}
        accountCashBalance="-100.00"
        accountUnrealizedGainLoss={null}
        accountUnrealizedGainTaxEstimate={null}
        estimatedAt={new Date('2026-05-10T00:00:00.000Z')}
        latestAccountValuation={createLatestValuation()}
        onboardingPending={false}
      />,
    );

    expect(screen.getByText('Liquidités négatives')).toBeVisible();
  });

  it('hides established onboarding guidance while keeping established information available', () => {
    const establishedPosition = createPosition({ hasHoldingHistory: true });

    expect(
      isAccountOnboardingPending({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        hasAnyValuationSnapshots: true,
        positions: [establishedPosition],
        readOnly: false,
      }),
    ).toBe(false);

    const establishedOnboarding = render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots
        positions={[establishedPosition]}
        readOnly={false}
      />,
    );
    expect(establishedOnboarding.container).toBeEmptyDOMElement();
    establishedOnboarding.unmount();

    renderAccountSummary(PORTFOLIO_ACCOUNT_KINDS.pea);
    expect(screen.getByText('Dernière valorisation')).toBeVisible();
    expect(screen.getByText(/1 000,00 € en supports/i)).toBeVisible();
  });

  it('keeps the exceptional balance recovery message available during onboarding', () => {
    const recovery = render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        hasAnyValuationSnapshots={false}
        positions={[]}
        readOnly={false}
      />,
    );
    expect(screen.getByText('Solde indisponible')).toBeVisible();
    recovery.unmount();
  });

  it('keeps the position quota gate attached to the onboarding action', () => {
    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots={false}
        positionLimitReached
        positions={[]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Ajouter un support' }),
    ).toHaveAttribute('data-position-limit-reached', 'true');
  });
});

function createAccount(
  kind: PortfolioAccountKind,
  overrides: Partial<PortfolioAccountDetail> = {},
): PortfolioAccountDetail {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    currency: 'EUR',
    id: 'account-1',
    institution: 'Banque',
    isArchived: false,
    kind,
    name: 'Compte test',
    openedAt: new Date('2021-04-12T00:00:00.000Z'),
    perContributionDeductibility: null,
    taxExitMode: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createPosition(
  overrides: Partial<PortfolioPositionHoldingSummary> = {},
): PortfolioPositionHoldingSummary {
  return {
    assetType: 'CASH',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    hasHoldingHistory: false,
    hasLinkedHistory: false,
    holdingMetric: 'AMOUNT',
    holdingValue: '0.00',
    id: 'position-1',
    isin: null,
    isArchived: false,
    label: 'Ligne de compte',
    symbol: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  } as PortfolioPositionHoldingSummary;
}

function getOnboardingPositions(kind: PortfolioAccountKind) {
  if (
    kind === PORTFOLIO_ACCOUNT_KINDS.livretA ||
    kind === PORTFOLIO_ACCOUNT_KINDS.termDeposit
  ) {
    return [createPosition()];
  }

  return [];
}

function renderAccountSummary(kind: PortfolioAccountKind) {
  return render(
    <AccountSummaryCards
      account={createAccount(kind)}
      accountCashBalance="0.00"
      accountUnrealizedGainLoss={null}
      accountUnrealizedGainTaxEstimate={null}
      estimatedAt={new Date('2026-05-10T00:00:00.000Z')}
      latestAccountValuation={createLatestValuation()}
    />,
  );
}

function getRenderedActionNames() {
  return screen
    .getAllByRole('button', { hidden: true })
    .map((button) => button.textContent?.trim() ?? '')
    .filter(Boolean);
}

function createLatestValuation(): PortfolioAccountValuationTimelinePoint {
  return {
    cashBalance: '0.00',
    positionValueTotal: '1000.00',
    positions: [],
    totalValue: '1000.00',
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: 1,
      valuedPositionsCount: 1,
    },
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  };
}
