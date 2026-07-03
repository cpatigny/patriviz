import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type { PortfolioPositionHoldingSummary } from '@/lib/types/portfolio';

jest.mock('./add-portfolio-position-dialog', () => ({
  AddPortfolioPositionDialog: () => <button>Ajouter un support</button>,
}));

jest.mock('./add-portfolio-transaction-dialog', () => ({
  AddPortfolioTransactionDialog: ({
    initialKind,
    initialPositionId,
    triggerLabel,
    triggerStyle,
  }: {
    initialKind: string;
    initialPositionId?: string;
    triggerLabel: string;
    triggerStyle?: string;
  }) => (
    <button
      data-kind={initialKind}
      data-position-id={initialPositionId ?? ''}
      data-style={triggerStyle ?? 'primary'}
    >
      {triggerLabel}
    </button>
  ),
}));

jest.mock('./add-portfolio-valuation-dialog', () => ({
  AddPortfolioValuationDialog: ({ triggerLabel }: { triggerLabel: string }) => (
    <button>{triggerLabel}</button>
  ),
}));

jest.mock('./portfolio-import-dialog', () => ({
  PortfolioImportDialog: ({ triggerLabel }: { triggerLabel: string }) => (
    <button>{triggerLabel}</button>
  ),
}));

describe('AccountOnboardingCard', () => {
  it('prioritizes missing term deposit contract guidance', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.termDeposit}
        hasAnyValuationSnapshots
        hasTermDepositContract={false}
        positions={[
          createPosition({
            hasHoldingHistory: true,
            hasLinkedHistory: true,
            holdingValue: '10000.00',
          }),
        ]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByText('Compléter les conditions du compte à terme'),
    ).toBeInTheDocument();
    expect(screen.getByText(/capital placé/i)).toBeInTheDocument();
    expect(screen.getByText(/Modifier le compte/i)).toBeInTheDocument();
  });

  it('guides term deposits toward account value before optional movements', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.termDeposit}
        hasAnyValuationSnapshots={false}
        hasTermDepositContract
        positions={[createPosition({ assetType: 'CASH' })]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Ajouter la valeur du compte' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter le versement initial' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.positionOpening);
    expect(
      screen.getByRole('button', { name: 'Ajouter un intérêt reçu' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.dividend);
    expect(
      screen.queryByRole('button', { name: 'Renseigner la valeur actuelle' }),
    ).not.toBeInTheDocument();
  });

  it('hides term deposit onboarding once account value exists', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');
    const { container } = render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.termDeposit}
        hasAnyValuationSnapshots
        hasTermDepositContract
        positions={[createPosition({ assetType: 'CASH' })]}
        readOnly={false}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('guides a new investment account toward its first position', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots={false}
        positions={[]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Ajouter la première ligne')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un support' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Importer des supports' }),
    ).toBeVisible();
  });

  it('uses wrapper support examples when onboarding an assurance-vie account', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        hasAnyValuationSnapshots={false}
        positions={[]}
        readOnly={false}
      />,
    );

    expect(screen.getByText(/fonds euros, une unité de compte/i)).toBeVisible();
    expect(screen.queryByText(/ligne de liquidités/i)).not.toBeInTheDocument();
  });

  it('guides accounts with positions toward their first operation and allows valuation-only setup', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots={false}
        positions={[createPosition()]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Ajouter la position initiale')).toBeVisible();
    const openingButton = screen.getByRole('button', {
      name: 'Ajouter une position initiale',
    });
    const depositButton = screen.getByRole('button', {
      name: 'Ajouter un versement',
    });
    const buyButton = screen.getByRole('button', {
      name: 'Ajouter un achat historique',
    });

    expect(openingButton).toBeVisible();
    expect(openingButton).toHaveAttribute(
      'data-kind',
      PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    );
    expect(openingButton).toHaveAttribute('data-position-id', 'position-1');
    expect(depositButton).toBeVisible();
    expect(depositButton).toHaveAttribute(
      'data-kind',
      PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    );
    expect(depositButton).toHaveAttribute('data-position-id', '');
    expect(depositButton).toHaveAttribute('data-style', 'secondary');
    expect(buyButton).toBeVisible();
    expect(buyButton).toHaveAttribute(
      'data-kind',
      PORTFOLIO_TRANSACTION_KINDS.buy,
    );
    expect(buyButton).toHaveAttribute('data-position-id', 'position-1');
    expect(buyButton).toHaveAttribute('data-style', 'secondary');
    expect(
      screen.getByRole('button', { name: 'Importer un CSV' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', {
        name: 'Saisir uniquement la valeur actuelle',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Aucun achat, versement ni prix de revient n’est ajouté/u,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/Ajoutez une position initiale pour démarrer vite/u),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', {
        name: 'Démarrer avec une position initiale',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Reconstituer les mouvements' }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Ajoutez les versements puis les achats correspondants/u,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Autres options' }),
    ).toBeVisible();
  });

  it('uses valid balance movements for single-balance savings accounts', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        hasAnyValuationSnapshots={false}
        positions={[
          createPosition({
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '0.00',
          }),
        ]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Ajouter le solde de départ' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.positionOpening);
    expect(
      screen.getByRole('button', { name: 'Ajouter un versement' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    expect(
      screen.getByRole('button', { name: 'Ajouter un versement' }),
    ).toHaveAttribute('data-position-id', 'position-1');
    expect(
      screen.getByRole('button', { name: 'Ajouter un retrait' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.sell);
    expect(
      screen.getByRole('button', { name: 'Ajouter un intérêt' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.dividend);
    expect(
      screen.queryByRole('button', { name: 'Ajouter un achat historique' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Démarrer avec le solde de départ' }),
    ).toBeVisible();
    expect(
      screen.getByText(/expliquent l’évolution du solde relevé/u),
    ).toBeVisible();
    expect(
      screen.queryByRole('heading', { name: 'Autres options' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: 'Saisir uniquement la valeur actuelle',
      }),
    ).not.toBeInTheDocument();
  });

  it('shows an explicit warning when a single-balance account has no balance line', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        hasAnyValuationSnapshots={false}
        positions={[]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Solde indisponible')).toBeVisible();
    expect(
      screen.getByText(/doit être initialisé avec un solde unique/i),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un support' }),
    ).not.toBeInTheDocument();
  });

  it('keeps guiding valuation-only accounts toward their first operation', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots
        positions={[createPosition()]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByText('Historique de détention à compléter'),
    ).toBeVisible();
    expect(
      screen.getByText(/Votre première valorisation est enregistrée/u),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter une position initiale' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.positionOpening);
    expect(
      screen.getByRole('button', { name: 'Ajouter un versement' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    expect(
      screen.getByRole('button', { name: 'Ajouter un achat historique' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    expect(
      screen.queryByRole('button', {
        name: 'Saisir uniquement la valeur actuelle',
      }),
    ).not.toBeInTheDocument();
  });

  it('lets assurance-vie users exit historical reconstruction with a valuation', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        hasFundingTransaction
        hasAnyValuationSnapshots={false}
        positions={[createPosition({ holdingMetric: 'AMOUNT' })]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByText('Versement enregistré, ajoutez l’investissement'),
    ).toBeVisible();
    expect(
      screen.getByText(/ou saisissez seulement la valeur actuelle/u),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un investissement' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    expect(
      screen.getByRole('button', {
        name: 'Saisir uniquement la valeur actuelle',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Importer un CSV' }),
    ).toBeVisible();
  });

  it('keeps first valuation as the next step after adding another assurance-vie support', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        hasFundingTransaction
        hasAnyValuationSnapshots={false}
        positions={[
          createPosition({ hasHoldingHistory: true, holdingMetric: 'AMOUNT' }),
          createPosition({
            holdingMetric: 'AMOUNT',
            id: 'position-2',
            label: 'Fonds euros',
          }),
        ]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Valoriser le compte')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter une valorisation' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un investissement' }),
    ).not.toBeInTheDocument();
  });

  it('guides funded accounts toward the matching historical buy', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasFundingTransaction
        hasAnyValuationSnapshots={false}
        positions={[createPosition()]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByText('Versement enregistré, ajoutez la détention'),
    ).toBeVisible();
    expect(screen.getByText(/Un versement est enregistré/u)).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un achat historique' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    expect(
      screen.getByRole('button', { name: 'Ajouter un achat historique' }),
    ).toHaveAttribute('data-style', 'primary');
    expect(
      screen.getByRole('button', { name: 'Ajouter un autre versement' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    expect(
      screen.getByRole('heading', { name: 'Compléter l’historique' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('heading', {
        name: 'Démarrer avec une position initiale',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Reconstituer les mouvements' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un versement' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Saisir uniquement la valeur actuelle',
      }),
    ).toBeVisible();
  });

  it('keeps funded and valued accounts on historical reconstruction only', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasFundingTransaction
        hasAnyValuationSnapshots
        positions={[createPosition()]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByText('Versement enregistré, ajoutez la détention'),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Reconstituer les mouvements' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un achat historique' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    expect(
      screen.getByRole('button', { name: 'Ajouter un achat historique' }),
    ).toHaveAttribute('data-style', 'primary');
    expect(
      screen.queryByRole('heading', {
        name: 'Démarrer avec une position initiale',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter une position initiale' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un versement' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un autre versement' }),
    ).not.toBeInTheDocument();
  });

  it('hides once the account has valuation and holding history', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    const { container } = render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        hasAnyValuationSnapshots
        positions={[createPosition({ hasHoldingHistory: true })]}
        readOnly={false}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

function createPosition(
  overrides: Partial<PortfolioPositionHoldingSummary> = {},
): PortfolioPositionHoldingSummary {
  return {
    assetType: 'ETF',
    bondCouponRate: null,
    bondIssuer: null,
    bondMaturityDate: null,
    bondNominalValue: null,
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    cryptoCustody: null,
    cryptoNetwork: null,
    fundProvider: null,
    fundShareClass: null,
    hasHoldingHistory: false,
    hasLinkedHistory: false,
    holdingMetric: 'QUANTITY',
    holdingValue: '0.00000000',
    id: 'position-1',
    isin: null,
    isArchived: false,
    label: 'ETF World',
    scpiSharePrice: null,
    scpiWithdrawalPrice: null,
    symbol: null,
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
    ...overrides,
  };
}
