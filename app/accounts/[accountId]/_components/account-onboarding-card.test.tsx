import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type { PortfolioPositionHoldingSummary } from '@/lib/types/portfolio';

jest.mock('./add-portfolio-position-dialog', () => ({
  AddPortfolioPositionDialog: ({ accountKind }: { accountKind: string }) => (
    <button data-style="primary">
      {accountKind === 'CRYPTO' ? 'Ajouter un actif' : 'Ajouter un support'}
    </button>
  ),
}));

jest.mock('./add-portfolio-transaction-dialog', () => ({
  AddPortfolioTransactionDialog: ({
    initialAmount,
    initialDescription,
    initialExecutedAt,
    initialKind,
    initialPositionId,
    triggerLabel,
    triggerStyle,
  }: {
    initialAmount?: string;
    initialDescription?: string;
    initialExecutedAt?: string;
    initialKind: string;
    initialPositionId?: string;
    triggerLabel: string;
    triggerStyle?: string;
  }) => (
    <button
      data-initial-amount={initialAmount ?? ''}
      data-initial-description={initialDescription ?? ''}
      data-initial-executed-at={initialExecutedAt ?? ''}
      data-kind={initialKind}
      data-position-id={initialPositionId ?? ''}
      data-style={triggerStyle ?? 'primary'}
    >
      {triggerLabel}
    </button>
  ),
}));

jest.mock('./add-portfolio-valuation-dialog', () => ({
  AddPortfolioValuationDialog: ({
    initialValuedAt,
    initialValuesByPositionId,
    triggerLabel,
    triggerVariant,
  }: {
    initialValuedAt?: string;
    initialValuesByPositionId?: Record<string, string>;
    triggerLabel: string;
    triggerVariant?: string;
  }) => (
    <button
      data-initial-valued-at={initialValuedAt ?? ''}
      data-initial-values={JSON.stringify(initialValuesByPositionId ?? {})}
      data-style={triggerVariant ?? 'primary'}
    >
      {triggerLabel}
    </button>
  ),
}));

jest.mock('./portfolio-import-dialog', () => ({
  PortfolioImportDialog: ({ triggerLabel }: { triggerLabel: string }) => (
    <button>{triggerLabel}</button>
  ),
}));

describe('AccountOnboardingCard', () => {
  it.each([
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      alternativeAction: 'Commencer par un versement',
      primaryAction: 'Ajouter ma première position',
      positions: [createPosition()],
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      alternativeAction: 'Commencer par un versement',
      primaryAction: 'Ajouter la valeur du support',
      positions: [createPosition({ holdingMetric: 'AMOUNT' })],
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
      alternativeAction: 'Ajouter le solde de départ',
      primaryAction: 'Ajouter le solde relevé',
      positions: [
        createPosition({
          assetType: 'CASH',
          holdingMetric: 'AMOUNT',
        }),
      ],
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
      alternativeAction: 'Utiliser le capital placé',
      primaryAction: 'Ajouter la valeur du compte',
      positions: [createPosition({ assetType: 'CASH' })],
    },
  ])(
    'keeps the $accountKind alternatives reachable without competing with the primary next step',
    async ({ accountKind, alternativeAction, primaryAction, positions }) => {
      const { AccountOnboardingCard } =
        await import('./account-onboarding-card');

      render(
        <AccountOnboardingCard
          accountId="account-1"
          accountKind={accountKind}
          hasAnyValuationSnapshots={false}
          hasTermDepositContract
          positions={positions}
          readOnly={false}
        />,
      );

      expect(screen.getByRole('button', { name: primaryAction })).toBeVisible();
      expect(
        screen
          .getByRole('button', { name: primaryAction })
          .closest('[data-onboarding-path]'),
      ).toHaveClass('space-y-4');
      expect(
        screen.getByRole('button', { name: primaryAction }),
      ).toHaveAttribute('data-style', 'primary');
      const trigger = screen.getByRole('button', {
        name: 'Comprendre les termes',
      });
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(document.querySelector('dd')).not.toBeInTheDocument();
      fireEvent.click(screen.getByText('Comprendre les termes'));
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(document.querySelector('dd')).toBeVisible();
      expect(
        screen.queryByRole('button', { name: alternativeAction }),
      ).not.toBeInTheDocument();

      const alternatives = screen.getByText('Je préfère une autre méthode');
      fireEvent.click(alternatives);

      expect(screen.getByText('Saisie guidée')).toBeVisible();
      const alternateActionButton = screen.getByRole('button', {
        name: alternativeAction,
      });
      expect(alternateActionButton).toBeVisible();
      expect(alternateActionButton).toHaveAttribute('data-style', 'secondary');
      expect(
        screen
          .getAllByRole('button')
          .filter((button) => button.getAttribute('data-style') === 'primary')
          .map((button) => button.textContent),
      ).toEqual([primaryAction]);
    },
  );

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
    expect(screen.getAllByText(/capital placé/i).length).toBeGreaterThan(0);
    expect(screen.getByText('Préparer le contrat')).toBeInTheDocument();
    expect(screen.getByText('Comprendre les termes')).toBeInTheDocument();
    expect(
      screen.getByText(/taux annuel brut et la date d’échéance/i),
    ).toBeInTheDocument();
  });

  it('guides term deposits toward account value before optional movements', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.termDeposit}
        accountOpenedAt="2026-01-15"
        hasAnyValuationSnapshots={false}
        hasTermDepositContract
        positions={[createPosition({ assetType: 'CASH' })]}
        readOnly={false}
        termDepositPrincipalAmount="10000.00"
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Ajouter la valeur du compte' }),
    ).toBeVisible();
    openOnboardingAlternatives();
    expect(
      screen.getByRole('button', { name: 'Utiliser le capital placé' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.positionOpening);
    expect(
      screen.getByRole('button', { name: 'Utiliser le capital placé' }),
    ).toHaveAttribute('data-initial-amount', '10000.00');
    expect(
      screen.getByRole('button', { name: 'Utiliser le capital placé' }),
    ).toHaveAttribute('data-initial-executed-at', '2026-01-15');
    expect(
      screen.getByRole('button', { name: 'Utiliser le capital placé' }),
    ).toHaveAttribute(
      'data-initial-description',
      'Capital placé à l’ouverture',
    );
    expect(
      screen.queryByRole('button', { name: 'Ajouter un intérêt reçu' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un retrait' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Renseigner la valeur actuelle' }),
    ).not.toBeInTheDocument();
  });

  it('uses historical-path copy after a term deposit initial funding', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.termDeposit}
        hasAnyValuationSnapshots={false}
        hasFundingTransaction
        hasTermDepositContract
        positions={[
          createPosition({
            assetType: 'CASH',
            hasHoldingHistory: true,
            hasLinkedHistory: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '10000.00',
          }),
        ]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByText('Ajouter la valeur du compte à terme'),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Le versement initial est enregistré. Ajoutez la valeur visible sur votre banque pour afficher ce compte dans le patrimoine.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Vous êtes dans le suivi historique : cette valeur complète le tableau de bord, puis vous pourrez ajouter les intérêts ou le retrait final si besoin.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter la valeur du compte' }),
    ).toBeVisible();
    expect(
      screen.queryByText(
        'Choisissez comment initialiser ce compte dans Patriviz : valeur actuelle ou historique des mouvements.',
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Choisissez un point de départ simple/u),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Autres façons de démarrer'),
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

    expect(screen.getByText('Configurer ce PEA')).toBeVisible();
    expect(
      screen.getByText(
        'Ajoutez d’abord la première ligne à suivre dans ce compte.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un support' }),
    ).toBeVisible();
    openOnboardingAlternatives();
    expect(
      screen.getByRole('button', { name: 'Importer des supports' }),
    ).toBeVisible();
    expect(
      screen.queryByText(/Choisissez comment démarrer le suivi/u),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Choisissez un point de départ simple/u),
    ).not.toBeInTheDocument();
  });

  it('uses asset wording when onboarding a crypto account', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        hasAnyValuationSnapshots={false}
        positions={[]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Configurer ce compte crypto')).toBeVisible();
    expect(
      screen.getByText(
        'Ajoutez d’abord le premier actif à suivre dans ce compte.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Un actif correspond à une crypto suivie dans ce compte.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un actif' }),
    ).toBeVisible();
    openOnboardingAlternatives();
    expect(
      screen.getByRole('button', { name: 'Importer des actifs' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Importer des supports' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Choisissez comment démarrer le suivi/u),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Choisissez un point de départ simple/u),
    ).not.toBeInTheDocument();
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

    expect(
      screen.getAllByText(/fonds euros, unité de compte/i).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/ligne de liquidités/i)).not.toBeInTheDocument();
  });

  it('starts amount-based supports from their current value or detailed history', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        hasAnyValuationSnapshots={false}
        positions={[createPosition({ holdingMetric: 'AMOUNT' })]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Commencer avec la valeur actuelle du support',
      }),
    ).toBeVisible();
    expect(
      screen.getAllByRole('button', { name: 'Ajouter la valeur du support' })
        .length,
    ).toBeGreaterThan(0);
    openOnboardingAlternatives();
    expect(
      screen.getByRole('heading', { name: 'Reconstituer mon historique' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter le montant initial' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.positionOpening);
    expect(
      screen.getByRole('button', { name: 'Commencer par un versement' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    expect(
      screen.getByRole('button', { name: 'Commencer par un versement' }),
    ).toHaveAttribute('data-style', 'secondary');
    expect(
      screen.queryByRole('button', { name: 'Ajouter un investissement' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: 'Saisir uniquement la valeur actuelle',
      }),
    ).not.toBeInTheDocument();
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

    expect(
      screen.getByRole('heading', {
        name: 'Commencer avec ma situation actuelle',
      }),
    ).toBeVisible();
    const openingButton = screen.getByRole('button', {
      name: 'Ajouter ma première position',
    });

    expect(openingButton).toBeVisible();
    expect(openingButton).toHaveAttribute(
      'data-kind',
      PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    );
    expect(openingButton).toHaveAttribute('data-position-id', 'position-1');
    openOnboardingAlternatives();
    const depositButton = screen.getByRole('button', {
      name: 'Commencer par un versement',
    });
    expect(depositButton).toBeVisible();
    expect(depositButton).toHaveAttribute(
      'data-kind',
      PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    );
    expect(depositButton).toHaveAttribute('data-position-id', '');
    expect(depositButton).toHaveAttribute('data-style', 'secondary');
    expect(
      screen.queryByRole('button', { name: 'Ajouter un achat historique' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Importer un CSV' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', {
        name: 'Saisir uniquement la valeur actuelle',
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Ajoutez plusieurs positions/u)).toBeVisible();
    expect(
      screen.getByText(
        /Vous confirmerez ensuite cette valeur comme première valorisation/u,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', {
        name: 'Commencer avec ma situation actuelle',
      }),
    ).toBeVisible();
    const recommendedBadge = screen.getByText('Recommandé');
    const quickStartHeading = screen.getByRole('heading', {
      name: 'Commencer avec ma situation actuelle',
    });
    expect(recommendedBadge).toBeVisible();
    expect(recommendedBadge.compareDocumentPosition(quickStartHeading)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(screen.getByText('Saisie guidée')).toBeVisible();
    expect(screen.getByText('Fichier déjà préparé')).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Reconstituer mon historique' }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Ajoutez les versements puis les achats correspondants/u,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Importer un fichier CSV' }),
    ).toBeVisible();
    expect(screen.getByText('Comprendre les termes')).toBeVisible();
    fireEvent.click(screen.getByText('Comprendre les termes'));
    expect(screen.getByText('Prix de revient')).toBeVisible();
    expect(
      screen.getByText(/votre patrimoine actuel sera suivi/u),
    ).toBeVisible();
  });

  it('uses balance valuation as the quick path for single-balance savings accounts', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountOpenedAt="2026-01-05"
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
      screen.getByRole('button', { name: 'Ajouter le solde relevé' }),
    ).toBeVisible();
    openOnboardingAlternatives();
    expect(
      screen.getByRole('button', { name: 'Ajouter le solde de départ' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.positionOpening);
    expect(
      screen.queryByRole('button', { name: 'Ajouter un versement' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un retrait' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un intérêt' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un achat historique' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Commencer avec mon solde actuel' }),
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
    fireEvent.click(screen.getByText('Comprendre les termes'));
    expect(screen.getByText('Solde relevé')).toBeVisible();
    expect(
      screen.getByText(/le compte apparaît dans votre patrimoine/u),
    ).toBeVisible();
    expect(
      screen.getByText(/solde de départ et les mouvements expliquent/u),
    ).toBeVisible();
  });

  it('uses valuation-step copy after a single-balance initial balance', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountOpenedAt="2026-01-05"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        hasAnyValuationSnapshots={false}
        positions={[
          createPosition({
            assetType: 'CASH',
            hasHoldingHistory: true,
            hasLinkedHistory: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '1000.00',
          }),
        ]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Ajouter le solde relevé')).toBeVisible();
    expect(
      screen.getByText(
        'Le solde de départ est enregistré. Ajoutez le solde relevé visible sur votre banque.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Il ne reste plus qu’une étape : le solde relevé est la valeur utilisée par le tableau de bord.',
      ),
    ).toBeVisible();
    const reuseButton = screen.getByRole('button', {
      name: 'Réutiliser ce montant',
    });

    expect(reuseButton).toHaveAttribute(
      'data-initial-values',
      '{"position-1":"1000.00"}',
    );
    expect(reuseButton).toHaveAttribute('data-initial-valued-at', '2026-01-05');
    expect(
      screen.getByText(
        /Votre solde de départ peut aussi servir de premier solde relevé/u,
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/afficher la valeur du compte dans le patrimoine/u),
    ).toBeVisible();
    openOnboardingAlternatives();
    expect(
      screen.getByRole('button', { name: 'Saisir un autre solde relevé' }),
    ).toHaveAttribute('data-initial-values', '{}');
    fireEvent.click(screen.getByText('Comprendre les termes'));
    expect(screen.getByText('Solde de départ')).toBeVisible();
    expect(screen.getByText('Solde relevé')).toBeVisible();
    expect(
      screen.queryByText(/Choisissez comment démarrer le suivi/u),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Choisissez un point de départ simple/u),
    ).not.toBeInTheDocument();
  });

  it('guides single-balance accounts from a first movement to the statement balance', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        hasFundingTransaction
        hasAnyValuationSnapshots={false}
        positions={[
          createPosition({
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '1000.00',
          }),
        ]}
        readOnly={false}
      />,
    );

    expect(
      screen.getByText(
        'Le mouvement est enregistré. Ajoutez le solde relevé visible sur votre banque.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter le solde relevé' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un versement' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un retrait' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un intérêt' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Autres façons de démarrer'),
    ).not.toBeInTheDocument();
  });

  it('hides single-balance onboarding once a statement balance exists', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    const { container } = render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.livretA}
        hasAnyValuationSnapshots
        positions={[
          createPosition({
            assetType: 'CASH',
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '0.00',
          }),
        ]}
        readOnly={false}
      />,
    );

    expect(container).toBeEmptyDOMElement();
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
      screen.getByRole('heading', {
        name: 'Commencer avec ma situation actuelle',
      }),
    ).toBeVisible();
    openOnboardingAlternatives();
    expect(
      screen.getByRole('heading', { name: 'Reconstituer mon historique' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter ma première position' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.positionOpening);
    expect(
      screen.getByRole('button', { name: 'Commencer par un versement' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.cashDeposit);
    expect(
      screen.queryByRole('button', { name: 'Ajouter un achat historique' }),
    ).not.toBeInTheDocument();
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

    expect(screen.getByText('Configurer cette assurance-vie')).toBeVisible();
    openOnboardingAlternatives();
    expect(
      screen.getByText(/Ajoutez un autre versement seulement/u),
    ).toBeVisible();
    expect(
      screen
        .getByText(/Ajoutez un autre versement seulement/u)
        .closest('[data-slot="accordion-content"]'),
    ).not.toBeNull();
    expect(
      screen.getByRole('button', { name: 'Ajouter un investissement' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    expect(
      screen.queryByRole('button', { name: 'Ajouter la valeur du support' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Importer un CSV' }),
    ).toBeVisible();
    expect(screen.getByText(/Importez un fichier CSV/u)).toBeVisible();
  });

  it('reuses the support initial amount as the next valuation step', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        hasFundingTransaction
        hasAnyValuationSnapshots={false}
        positions={[
          createPosition({
            hasHoldingHistory: true,
            holdingMetric: 'AMOUNT',
            holdingValue: '4200.00',
          }),
        ]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Ajouter la valeur du support')).toBeVisible();
    expect(
      screen.getByText(
        'Le montant initial ou l’investissement est enregistré. Ajoutez la valeur actuelle du support pour l’afficher dans votre patrimoine.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Il ne reste plus qu’une étape : cette valeur affiche le support dans le patrimoine, puis vous pourrez compléter l’historique si besoin.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Réutiliser ce montant' }),
    ).toHaveAttribute(
      'data-initial-values',
      JSON.stringify({ 'position-1': '4200.00' }),
    );
    openOnboardingAlternatives();
    expect(
      screen.getByRole('button', {
        name: 'Saisir une autre valeur du support',
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Ajouter un investissement' }),
    ).not.toBeInTheDocument();
  });

  it('reuses a PEA opening position value as the next valuation step', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.pea}
        accountOpenedAt="2026-01-05"
        hasAnyValuationSnapshots={false}
        initialValuationValuesByPositionId={{ 'position-1': '1024.60' }}
        positions={[
          createPosition({
            hasHoldingHistory: true,
            holdingMetric: 'QUANTITY',
            holdingValue: '2.00000000',
            latestHoldingTransactionAt: new Date('2026-02-10T00:00:00.000Z'),
          }),
        ]}
        readOnly={false}
      />,
    );

    expect(screen.getByText('Ajouter la première valorisation')).toBeVisible();
    expect(
      screen.getByText(
        'La valeur saisie avec la position initiale peut servir de première valorisation. Patriviz l’utilisera pour afficher cette ligne dans le patrimoine.',
      ),
    ).toBeVisible();
    const reuseButton = screen.getByRole('button', {
      name: 'Réutiliser la valeur',
    });

    expect(reuseButton).toHaveAttribute(
      'data-initial-values',
      JSON.stringify({ 'position-1': '1024.60' }),
    );
    expect(reuseButton).toHaveAttribute('data-initial-valued-at', '2026-02-10');
    openOnboardingAlternatives();
    expect(
      screen.getByRole('button', { name: 'Saisir une autre valorisation' }),
    ).toHaveAttribute('data-initial-valued-at', '');
  });

  it('hides support onboarding once the support value is recorded', async () => {
    const { AccountOnboardingCard } = await import('./account-onboarding-card');

    const { container } = render(
      <AccountOnboardingCard
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        hasAnyValuationSnapshots
        positions={[createPosition({ holdingMetric: 'AMOUNT' })]}
        readOnly={false}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    [
      PORTFOLIO_ACCOUNT_KINDS.pea,
      createPosition({ hasHoldingHistory: true }),
      'La position est enregistrée. Ajoutez une valorisation pour afficher la valeur actuelle du compte.',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.brokerage,
      createPosition({ hasHoldingHistory: true }),
      'La position est enregistrée. Ajoutez une valorisation pour afficher la valeur actuelle du compte.',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.crypto,
      createPosition({
        assetType: 'CRYPTO',
        hasHoldingHistory: true,
        symbol: 'BTC',
      }),
      'La détention crypto est enregistrée. Ajoutez une valorisation pour afficher sa valeur actuelle.',
    ],
  ])(
    'uses valuation-step copy after the first holding for %s',
    async (accountKind, position, description) => {
      const { AccountOnboardingCard } =
        await import('./account-onboarding-card');

      render(
        <AccountOnboardingCard
          accountId="account-1"
          accountKind={accountKind}
          hasAnyValuationSnapshots={false}
          positions={[position]}
          readOnly={false}
        />,
      );

      expect(
        screen.getByText('Ajouter la première valorisation'),
      ).toBeVisible();
      expect(screen.getByText(description)).toBeVisible();
      expect(
        screen.getByText(
          'Il ne reste plus qu’une étape : cette valorisation donne la valeur visible du compte, puis vous pourrez compléter l’historique si besoin.',
        ),
      ).toBeVisible();
      expect(
        screen.getByRole('button', { name: 'Ajouter une valorisation' }),
      ).toBeVisible();
      expect(
        screen.queryByText(/Choisissez comment démarrer le suivi/u),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(/Choisissez un point de départ simple/u),
      ).not.toBeInTheDocument();
    },
  );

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

    expect(screen.getByText('Configurer ce PEA')).toBeVisible();
    openOnboardingAlternatives();
    expect(
      screen.getByText(
        'Le versement est enregistré. Ajoutez maintenant l’achat correspondant pour compléter l’historique.',
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/Ajoutez un autre versement seulement/u),
    ).toBeVisible();
    expect(
      screen
        .getByText(/Ajoutez un autre versement seulement/u)
        .closest('[data-slot="accordion-content"]'),
    ).not.toBeNull();
    expect(
      screen.queryByText(/Choisissez comment démarrer le suivi/u),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Choisissez un point de départ simple/u),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Ajouter un achat historique' }),
    ).toHaveAttribute('data-kind', PORTFOLIO_TRANSACTION_KINDS.buy);
    expect(
      screen.getByRole('button', { name: 'Ajouter un achat historique' }),
    ).toHaveAttribute('data-style', 'primary');
    expect(
      screen
        .getByRole('button', { name: 'Ajouter un achat historique' })
        .closest('[data-onboarding-path]'),
    ).toHaveClass('space-y-4');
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
      screen.queryByRole('button', {
        name: 'Saisir uniquement la valeur actuelle',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ajouter une valorisation' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Importer un CSV' }),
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

    expect(screen.getByText('Configurer ce PEA')).toBeVisible();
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

function openOnboardingAlternatives() {
  fireEvent.click(screen.getByText('Je préfère une autre méthode'));
}
