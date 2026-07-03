'use client';

/**
 * @fileoverview Account-detail onboarding card for newly created accounts.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Badge } from '@/components/ui/badge';
import { StatusAlert } from '@/components/ui/status-alert';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import {
  getPortfolioAccountBehavior,
  isSingleBalancePortfolioAccountKind,
} from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { getAccountDetailSubjectCopy } from './account-detail-copy';
import { isAccountOnboardingPending } from './account-onboarding-state';
import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { AddPortfolioTransactionDialog } from './add-portfolio-transaction-dialog';
import { AddPortfolioValuationDialog } from './add-portfolio-valuation-dialog';
import { PortfolioImportDialog } from './portfolio-import-dialog';

const VALUATION_ONLY_ACTION_LABEL = 'Saisir uniquement la valeur actuelle';
const VALUATION_ONLY_HELP =
  'Utile pour faire apparaître le compte avec sa valeur actuelle. Aucun achat, versement ni prix de revient n’est ajouté.';

type AccountOnboardingCardProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  canUsePortfolioImports?: boolean;
  currentPlan?: BillingPlan;
  hasFundingTransaction?: boolean;
  hasTermDepositContract?: boolean;
  hasAnyValuationSnapshots: boolean;
  onPositionCreated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  positionLimitReached?: boolean;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  transactionLimitReached?: boolean;
  valuationLimitReached?: boolean;
};

/**
 * Guides the next action after account creation until the account has enough
 * data to avoid an incomplete first dashboard experience.
 *
 * @param props Account state and mutation callbacks.
 * @returns Contextual onboarding card, or null once setup is complete.
 */
export function AccountOnboardingCard({
  accountId,
  accountKind,
  accountOpenedAt,
  canUsePortfolioImports = true,
  currentPlan = BILLING_PLANS.free,
  hasFundingTransaction = false,
  hasTermDepositContract = true,
  hasAnyValuationSnapshots,
  onPositionCreated,
  onTransactionCreated,
  onValuationsCreated,
  positionLimitReached = false,
  positions,
  readOnly,
  transactionLimitReached = false,
  valuationLimitReached = false,
}: AccountOnboardingCardProps) {
  if (readOnly) {
    return null;
  }

  if (
    shouldShowTermDepositContractOnboarding(accountKind, hasTermDepositContract)
  ) {
    return (
      <Card className="border-app-accent/35 px-6 py-6">
        <div className="max-w-3xl space-y-3">
          <CardLabel>Démarrage</CardLabel>
          <div className="space-y-2">
            <CardTitle size="lg">
              Compléter les conditions du compte à terme
            </CardTitle>
            <CardDescription>
              Ajoutez le capital placé, le taux annuel brut et la date
              d’échéance depuis l’action Modifier le compte. Vous pourrez
              ensuite ajouter la valeur du compte et les intérêts reçus.
            </CardDescription>
          </div>
        </div>
      </Card>
    );
  }

  const onboardingState = getAccountOnboardingCardState({
    accountKind,
    hasAnyValuationSnapshots,
    positions,
  });

  if (
    !isAccountOnboardingPending({
      accountKind,
      hasAnyValuationSnapshots,
      positions,
      readOnly,
    })
  ) {
    return null;
  }

  const nextStep = getAccountOnboardingNextStep({
    accountKind,
    hasFundingTransaction,
    hasAnyValuationSnapshots,
    hasPositions: onboardingState.hasPositions,
    hasPositionsWithoutHolding: onboardingState.hasPositionsWithoutHolding,
    singleBalance: onboardingState.singleBalance,
    subjectLabel: onboardingState.subjectLabel,
  });

  return (
    <Card className="border-app-accent/35 px-6 py-6">
      <div className="max-w-4xl space-y-4">
        <div className="space-y-3">
          <CardLabel>Démarrage</CardLabel>
          <div className="space-y-2">
            <CardTitle size="lg">{nextStep.title}</CardTitle>
            <CardDescription>{nextStep.description}</CardDescription>
          </div>
        </div>
        <AccountOnboardingActions
          accountId={accountId}
          accountKind={accountKind}
          accountOpenedAt={accountOpenedAt}
          canUsePortfolioImports={canUsePortfolioImports}
          currentPlan={currentPlan}
          firstPositionWithoutHolding={
            onboardingState.firstPositionWithoutHolding
          }
          hasAnyValuationSnapshots={hasAnyValuationSnapshots}
          hasPositions={onboardingState.hasPositions}
          nextStep={nextStep}
          onPositionCreated={onPositionCreated}
          onTransactionCreated={onTransactionCreated}
          onValuationsCreated={onValuationsCreated}
          positionLimitReached={positionLimitReached}
          positions={positions}
          singleBalance={onboardingState.singleBalance}
          transactionLimitReached={transactionLimitReached}
          valuationLimitReached={valuationLimitReached}
        />
      </div>
    </Card>
  );
}

function shouldShowTermDepositContractOnboarding(
  accountKind: PortfolioAccountKind,
  hasTermDepositContract: boolean,
) {
  return accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit
    ? !hasTermDepositContract
    : false;
}

function getAccountOnboardingCardState({
  accountKind,
  hasAnyValuationSnapshots,
  positions,
}: {
  accountKind: PortfolioAccountKind;
  hasAnyValuationSnapshots: boolean;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const hasPositions = positions.length > 0;
  const hasPositionWithHolding = positions.some(
    (position) => position.hasHoldingHistory === true,
  );
  const shouldPrioritizeFirstValuation =
    !hasAnyValuationSnapshots && hasPositionWithHolding;
  const firstPositionWithoutHolding = shouldPrioritizeFirstValuation
    ? null
    : (positions.find((position) => position.hasHoldingHistory !== true) ??
      null);

  return {
    firstPositionWithoutHolding,
    hasPositions,
    hasPositionsWithoutHolding: Boolean(firstPositionWithoutHolding),
    singleBalance,
    subjectLabel: subjectCopy.singular,
  };
}

type AccountOnboardingNextStep = ReturnType<
  typeof getAccountOnboardingNextStep
>;

function AccountOnboardingActions({
  accountId,
  accountKind,
  accountOpenedAt,
  canUsePortfolioImports,
  currentPlan,
  firstPositionWithoutHolding,
  hasAnyValuationSnapshots,
  hasPositions,
  nextStep,
  onPositionCreated,
  onTransactionCreated,
  onValuationsCreated,
  positionLimitReached,
  positions,
  singleBalance,
  transactionLimitReached,
  valuationLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
  firstPositionWithoutHolding: PortfolioPositionHoldingSummary | null;
  hasAnyValuationSnapshots: boolean;
  hasPositions: boolean;
  nextStep: AccountOnboardingNextStep;
  onPositionCreated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  positionLimitReached: boolean;
  positions: PortfolioPositionHoldingSummary[];
  singleBalance: boolean;
  transactionLimitReached: boolean;
  valuationLimitReached: boolean;
}) {
  if (!hasPositions) {
    if (singleBalance) {
      return (
        <StatusAlert
          className="max-w-2xl rounded-xl"
          variant="warning"
          title="Solde indisponible"
          description="Ce type de compte doit être initialisé avec un solde unique. Rechargez la page avant de saisir vos mouvements ou vos soldes relevés."
        />
      );
    }

    return (
      <div className="space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <AddPortfolioPositionDialog
            accountId={accountId}
            accountKind={accountKind}
            currentPlan={currentPlan}
            onPositionCreated={onPositionCreated}
            positionLimitReached={positionLimitReached}
          />
          <PortfolioImportDialog
            accountId={accountId}
            canUsePortfolioImports={canUsePortfolioImports}
            currentPlan={currentPlan}
            kind={PORTFOLIO_IMPORT_KINDS.positionsCsv}
            triggerLabel="Importer des supports"
          />
        </div>
        <p className="text-sm leading-6 text-muted-foreground">
          {nextStep.detail}
        </p>
      </div>
    );
  }

  if (!firstPositionWithoutHolding) {
    return (
      <div className="space-y-2">
        {!hasAnyValuationSnapshots
          ? renderOnboardingValuationDialog({
              accountId,
              accountKind,
              accountOpenedAt,
              currentPlan,
              onValuationsCreated,
              positions,
              title: getFirstValuationTitle(accountKind),
              triggerLabel: nextStep.valuationActionLabel,
              triggerVariant: 'primary',
              valuationLimitReached,
            })
          : null}
        <p className="text-sm leading-6 text-muted-foreground">
          {nextStep.detail}
        </p>
      </div>
    );
  }

  if (nextStep.layout === 'historical-continuation') {
    return (
      <div className="space-y-5">
        <section className="max-w-2xl space-y-4 rounded-xl border border-border bg-secondary/40 px-4 py-4">
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-foreground">
              {nextStep.historicalSectionTitle ?? 'Compléter l’historique'}
            </h3>
            <p className="text-sm leading-6 text-muted-foreground">
              {nextStep.detail}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit &&
            !hasAnyValuationSnapshots ? (
              renderOnboardingValuationDialog({
                accountId,
                accountKind,
                accountOpenedAt,
                currentPlan,
                onValuationsCreated,
                positions,
                title: 'Ajouter la valeur du compte',
                triggerLabel: nextStep.operationActionLabel,
                triggerVariant: 'primary',
                valuationLimitReached,
              })
            ) : (
              <AddPortfolioTransactionDialog
                accountId={accountId}
                accountKind={accountKind}
                accountOpenedAt={accountOpenedAt}
                currentPlan={currentPlan}
                initialKind={nextStep.transactionKind}
                initialPositionId={firstPositionWithoutHolding.id}
                onTransactionCreated={onTransactionCreated}
                positions={positions}
                triggerLabel={nextStep.operationActionLabel}
                transactionLimitReached={transactionLimitReached}
              />
            )}
            {nextStep.historicalOperationActions.map((action) => (
              <AddPortfolioTransactionDialog
                key={action.transactionKind}
                accountId={accountId}
                accountKind={accountKind}
                accountOpenedAt={accountOpenedAt}
                currentPlan={currentPlan}
                initialKind={action.transactionKind}
                initialPositionId={
                  action.prefillPosition ? firstPositionWithoutHolding.id : ''
                }
                onTransactionCreated={onTransactionCreated}
                positions={positions}
                triggerLabel={action.label}
                triggerStyle="secondary"
                transactionLimitReached={transactionLimitReached}
              />
            ))}
          </div>
        </section>

        {renderAccountOnboardingSecondaryActions({
          accountId,
          accountKind,
          accountOpenedAt,
          canUsePortfolioImports,
          currentPlan,
          hasAnyValuationSnapshots,
          onValuationsCreated,
          positions,
          valuationLimitReached,
        })}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <section className="space-y-4 rounded-xl border border-app-divider-accent-soft bg-app-accent-muted/20 px-4 py-4">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                {nextStep.quickStartTitle}
              </h3>
              <Badge size="status" variant="accent">
                Recommandé
              </Badge>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">
              {getQuickStartDescription(accountKind)}
            </p>
          </div>
          {accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit ? (
            renderOnboardingValuationDialog({
              accountId,
              accountKind,
              accountOpenedAt,
              currentPlan,
              onValuationsCreated,
              positions,
              title: 'Ajouter la valeur du compte',
              triggerLabel: nextStep.operationActionLabel,
              triggerVariant: 'primary',
              valuationLimitReached,
            })
          ) : (
            <AddPortfolioTransactionDialog
              accountId={accountId}
              accountKind={accountKind}
              accountOpenedAt={accountOpenedAt}
              currentPlan={currentPlan}
              initialKind={nextStep.transactionKind}
              initialPositionId={firstPositionWithoutHolding.id}
              onTransactionCreated={onTransactionCreated}
              positions={positions}
              triggerLabel={nextStep.operationActionLabel}
              transactionLimitReached={transactionLimitReached}
            />
          )}
        </section>

        <section className="space-y-4 rounded-xl border border-border bg-secondary/40 px-4 py-4">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                {getHistoricalSectionTitle(accountKind)}
              </h3>
              <Badge size="status" variant="surface">
                Détaillé
              </Badge>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">
              {nextStep.historicalSectionDescription}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {nextStep.historicalOperationActions.map((action) => (
              <AddPortfolioTransactionDialog
                key={action.transactionKind}
                accountId={accountId}
                accountKind={accountKind}
                accountOpenedAt={accountOpenedAt}
                currentPlan={currentPlan}
                initialKind={action.transactionKind}
                initialPositionId={
                  action.prefillPosition ? firstPositionWithoutHolding.id : ''
                }
                onTransactionCreated={onTransactionCreated}
                positions={positions}
                triggerLabel={action.label}
                triggerStyle="secondary"
                transactionLimitReached={transactionLimitReached}
              />
            ))}
          </div>
        </section>
      </div>

      {renderAccountOnboardingSecondaryActions({
        accountId,
        accountKind,
        accountOpenedAt,
        canUsePortfolioImports,
        currentPlan,
        hasAnyValuationSnapshots,
        onValuationsCreated,
        positions,
        valuationLimitReached,
      })}
    </div>
  );
}

function renderOnboardingValuationDialog({
  accountId,
  accountKind,
  accountOpenedAt,
  currentPlan,
  onValuationsCreated,
  positions,
  title,
  triggerLabel,
  triggerVariant,
  valuationLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  currentPlan: BillingPlan;
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  title: string;
  triggerLabel: string;
  triggerVariant: 'primary' | 'secondary';
  valuationLimitReached: boolean;
}) {
  const isTermDeposit = accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit;

  return (
    <AddPortfolioValuationDialog
      accountId={accountId}
      accountKind={accountKind}
      accountOpenedAt={accountOpenedAt}
      currentPlan={currentPlan}
      description={
        isTermDeposit
          ? 'Saisissez le montant visible sur votre relevé ou espace bancaire. Cette valeur alimente le tableau de bord et les analyses.'
          : undefined
      }
      isAccountOnboarding
      label={isTermDeposit ? 'Valeur du compte' : undefined}
      onValuationsCreated={onValuationsCreated}
      positions={positions}
      title={title}
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
      valuationLimitReached={valuationLimitReached}
    />
  );
}

function getFirstValuationTitle(accountKind: PortfolioAccountKind) {
  return accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit
    ? 'Ajouter la valeur du compte'
    : 'Ajouter une première valorisation';
}

function renderAccountOnboardingSecondaryActions({
  accountId,
  accountKind,
  accountOpenedAt,
  canUsePortfolioImports,
  currentPlan,
  hasAnyValuationSnapshots,
  onValuationsCreated,
  positions,
  valuationLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
  hasAnyValuationSnapshots: boolean;
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  valuationLimitReached: boolean;
}) {
  const isSingleBalance =
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'balance';

  if (hasAnyValuationSnapshots) {
    return (
      <div className="pt-1">
        <PortfolioImportDialog
          accountId={accountId}
          canUsePortfolioImports={canUsePortfolioImports}
          currentPlan={currentPlan}
          triggerClassName="border border-border bg-transparent"
          triggerLabel="Importer un CSV"
          triggerVariant="surfaceGhost"
        />
      </div>
    );
  }

  if (isSingleBalance) {
    return null;
  }

  return (
    <section className="space-y-3 pt-1">
      <div className="max-w-2xl">
        <h3 className="text-sm font-medium text-foreground">Autres options</h3>
        <p className="text-sm leading-6 text-muted-foreground">
          {VALUATION_ONLY_HELP}
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <AddPortfolioValuationDialog
          accountId={accountId}
          accountKind={accountKind}
          accountOpenedAt={accountOpenedAt}
          currentPlan={currentPlan}
          isAccountOnboarding
          onValuationsCreated={onValuationsCreated}
          positions={positions}
          title="Ajouter une première valorisation"
          triggerLabel={VALUATION_ONLY_ACTION_LABEL}
          triggerVariant="secondary"
          valuationLimitReached={valuationLimitReached}
        />
        <PortfolioImportDialog
          accountId={accountId}
          canUsePortfolioImports={canUsePortfolioImports}
          currentPlan={currentPlan}
          triggerClassName="border border-border bg-transparent"
          triggerLabel="Importer un CSV"
          triggerVariant="surfaceGhost"
        />
      </div>
    </section>
  );
}

function getAccountOnboardingNextStep({
  accountKind,
  hasFundingTransaction,
  hasAnyValuationSnapshots,
  hasPositions,
  hasPositionsWithoutHolding,
  singleBalance,
  subjectLabel,
}: {
  accountKind: PortfolioAccountKind;
  hasFundingTransaction: boolean;
  hasAnyValuationSnapshots: boolean;
  hasPositions: boolean;
  hasPositionsWithoutHolding: boolean;
  singleBalance: boolean;
  subjectLabel: string;
}) {
  if (!hasPositions) {
    if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
      return {
        description:
          'Ajoutez la valeur du compte pour intégrer ce compte à terme à votre patrimoine.',
        detail:
          'Le capital placé décrit le contrat. La valeur du compte correspond au montant visible sur votre relevé ou espace bancaire.',
        historicalOperationActions: [],
        historicalSectionDescription:
          'Ajoutez ensuite les intérêts reçus, versements ou retraits uniquement quand ils apparaissent réellement sur le compte.',
        layout: 'first-position' as const,
        operationActionLabel: 'Ajouter la valeur du compte',
        quickStartTitle: 'Ajouter la valeur du compte',
        title: 'Ajouter la valeur du compte',
        transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        valuationActionLabel: 'Ajouter la valeur du compte',
      };
    }

    return {
      description: singleBalance
        ? 'Ajoutez le solde actuel pour commencer le suivi de ce compte.'
        : `Ajoutez le premier ${subjectLabel} suivi dans ce compte.`,
      detail: singleBalance
        ? 'Le solde sert de base aux graphiques et aux montants affichés sur le tableau de bord.'
        : getFirstPositionDetail(accountKind),
      historicalOperationActions: [],
      historicalSectionDescription:
        'Reconstituez les mouvements passés si vous voulez suivre précisément l’historique.',
      layout: 'first-position' as const,
      operationActionLabel: singleBalance
        ? 'Ajouter un solde'
        : 'Ajouter un support',
      quickStartTitle: singleBalance
        ? 'Démarrer avec un solde'
        : 'Démarrer avec un support',
      title: singleBalance ? 'Ajouter le solde' : 'Ajouter la première ligne',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      valuationActionLabel: VALUATION_ONLY_ACTION_LABEL,
    };
  }

  if (hasPositionsWithoutHolding) {
    const operationCopy = getFirstOperationCopy(accountKind);

    return getHoldingHistoryOnboardingNextStep({
      hasAnyValuationSnapshots,
      hasFundingTransaction,
      operationCopy,
    });
  }

  return {
    description:
      'Ajoutez une première valeur pour faire apparaître ce compte dans le tableau de bord.',
    detail:
      'Cette valeur devient le point de départ du suivi. Vous pourrez ensuite compléter l’historique quand vous le souhaitez.',
    historicalOperationActions: [],
    historicalSectionDescription:
      'Reconstituez les mouvements passés si vous voulez suivre précisément l’historique.',
    layout: 'valuation' as const,
    operationActionLabel: 'Ajouter une opération',
    quickStartTitle: 'Démarrer avec une opération',
    title: 'Valoriser le compte',
    transactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
    valuationActionLabel: 'Ajouter une valorisation',
  };
}

function getQuickStartDescription(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'À choisir pour indiquer le montant visible sur votre relevé ou espace bancaire. Cette valeur alimente le tableau de bord et les analyses.';
  }

  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'balance') {
    return 'Renseignez le solde de départ vu sur votre relevé bancaire. Les mouvements pourront ensuite expliquer son évolution.';
  }

  return 'À choisir si vous voulez renseigner ce que vous détenez déjà sans ressaisir tous les mouvements passés.';
}

function getHistoricalSectionTitle(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Retracer les mouvements';
  }

  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  return presentationFamily === 'balance'
    ? 'Ajouter les mouvements'
    : 'Reconstituer les mouvements';
}

function getHoldingHistoryOnboardingNextStep({
  hasAnyValuationSnapshots,
  hasFundingTransaction,
  operationCopy,
}: {
  hasAnyValuationSnapshots: boolean;
  hasFundingTransaction: boolean;
  operationCopy: ReturnType<typeof getFirstOperationCopy>;
}) {
  if (hasFundingTransaction) {
    return {
      description: operationCopy.afterFundingDescription,
      detail: operationCopy.afterFundingDetail,
      operationActionLabel: operationCopy.afterFundingActionLabel,
      historicalOperationActions: hasAnyValuationSnapshots
        ? []
        : operationCopy.afterFundingOperationActions,
      historicalSectionTitle: hasAnyValuationSnapshots
        ? 'Reconstituer les mouvements'
        : 'Compléter l’historique',
      historicalSectionDescription: operationCopy.historicalSectionDescription,
      layout: 'historical-continuation' as const,
      quickStartTitle: operationCopy.quickStartTitle,
      title: operationCopy.afterFundingTitle,
      transactionKind: operationCopy.afterFundingTransactionKind,
      valuationActionLabel: VALUATION_ONLY_ACTION_LABEL,
    };
  }

  if (hasAnyValuationSnapshots) {
    return {
      description: operationCopy.afterValuationDescription,
      detail: operationCopy.afterValuationDetail,
      operationActionLabel: operationCopy.actionLabel,
      historicalOperationActions: operationCopy.historicalOperationActions,
      historicalSectionDescription: operationCopy.historicalSectionDescription,
      layout: 'initial-options' as const,
      quickStartTitle: operationCopy.quickStartTitle,
      title: operationCopy.afterValuationTitle,
      transactionKind: operationCopy.transactionKind,
      valuationActionLabel: VALUATION_ONLY_ACTION_LABEL,
    };
  }

  return {
    description: operationCopy.description,
    detail: operationCopy.detail,
    operationActionLabel: operationCopy.actionLabel,
    historicalOperationActions: operationCopy.historicalOperationActions,
    historicalSectionDescription: operationCopy.historicalSectionDescription,
    layout: 'initial-options' as const,
    quickStartTitle: operationCopy.quickStartTitle,
    title: operationCopy.title,
    transactionKind: operationCopy.transactionKind,
    valuationActionLabel: VALUATION_ONLY_ACTION_LABEL,
  };
}

function getFirstPositionDetail(accountKind: PortfolioAccountKind) {
  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'support') {
    return 'Un support peut être un fonds euros, une unité de compte ou un support d’épargne selon le type de compte.';
  }

  return 'Un support peut être un titre, une poche crypto ou une ligne de liquidités selon le type de compte.';
}

function getFirstOperationCopy(accountKind: PortfolioAccountKind) {
  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'balance') {
    if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
      return {
        actionLabel: 'Ajouter la valeur du compte',
        afterFundingActionLabel: 'Ajouter la valeur du compte',
        afterFundingDescription:
          'Un versement initial est enregistré. Ajoutez la valeur du compte pour l’afficher dans le tableau de bord et les analyses.',
        afterFundingDetail:
          'Le versement initial sert à retracer l’historique. Il ne met pas à jour la valeur affichée du compte.',
        afterFundingOperationActions:
          createTermDepositHistoricalOperationActions(),
        afterFundingTitle: 'Versement initial enregistré',
        afterFundingTransactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
        afterValuationDescription:
          'La valeur du compte est enregistrée. Vous pouvez maintenant ajouter les mouvements utiles, ou continuer avec cette valeur suivie.',
        afterValuationDetail:
          'Les intérêts reçus, versements et retraits passés peuvent être saisis ensuite pour expliquer l’évolution du compte.',
        afterValuationTitle: 'Mouvements à ajouter',
        description:
          'Ajoutez d’abord la valeur du compte visible sur votre banque.',
        detail:
          'Cette valeur n’empêche pas de retracer l’historique : vous pourrez ajouter ensuite les intérêts reçus, versements ou retraits passés.',
        historicalOperationActions:
          createTermDepositHistoricalOperationActions(),
        historicalSectionDescription:
          'Ces mouvements servent à retracer l’historique. Ils ne remplacent pas la valeur du compte utilisée par le tableau de bord.',
        quickStartTitle: 'Ajouter la valeur du compte',
        title: 'Ajouter la valeur du compte',
        transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      };
    }

    return {
      actionLabel: 'Ajouter le solde de départ',
      afterFundingActionLabel: 'Ajouter un versement',
      afterFundingDescription:
        'Un premier versement est enregistré. Ajoutez le solde relevé pour fixer la référence du compte.',
      afterFundingDetail:
        'Les autres versements, retraits ou intérêts serviront ensuite à expliquer l’évolution du solde.',
      afterFundingOperationActions: createBalanceHistoricalOperationActions(),
      afterFundingTitle: 'Versement enregistré',
      afterFundingTransactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
      afterValuationDescription:
        'Votre premier solde relevé est enregistré. Ajoutez les mouvements qui expliquent son évolution quand vous voulez détailler l’historique.',
      afterValuationDetail:
        'Versements, retraits et intérêts restent séparés du solde relevé : ils documentent les variations entre deux relevés.',
      afterValuationTitle: 'Mouvements à ajouter',
      description:
        'Ajoutez d’abord le solde de départ vu sur votre relevé bancaire.',
      detail:
        'Les mouvements ajoutés ensuite expliqueront l’évolution du solde relevé.',
      historicalOperationActions: createBalanceHistoricalOperationActions(),
      historicalSectionDescription:
        'Ajoutez les versements, retraits et intérêts qui expliquent l’évolution du solde relevé.',
      quickStartTitle: 'Démarrer avec le solde de départ',
      title: 'Ajouter le solde de départ',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    };
  }

  if (presentationFamily === 'support') {
    return {
      actionLabel: 'Ajouter une position initiale',
      afterFundingActionLabel: 'Ajouter un investissement',
      afterFundingDescription:
        'Un versement est enregistré. Ajoutez maintenant l’investissement correspondant, ou saisissez seulement la valeur actuelle si vous ne voulez pas détailler l’historique.',
      afterFundingDetail:
        'Ajoutez un autre versement seulement si plusieurs apports ont financé cet investissement.',
      afterFundingOperationActions: createAfterFundingOperationActions(),
      afterFundingTitle: 'Versement enregistré, ajoutez l’investissement',
      afterFundingTransactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
      afterValuationDescription:
        'Votre première valorisation est enregistrée. Complétez l’historique quand vous voulez suivre le montant investi et la performance.',
      afterValuationDetail:
        'La position initiale évite de recréer tous les versements passés. Pour reconstituer l’historique, ajoutez les versements puis les investissements correspondants.',
      afterValuationTitle: 'Historique du montant à compléter',
      description:
        'Ajoutez une position initiale pour démarrer vite, ou reconstituez les mouvements si vous voulez détailler les versements et arbitrages passés.',
      detail:
        'Pour reconstituer l’historique, ajoutez les versements puis les investissements correspondants. Un investissement seul peut créer un écart dans les mouvements.',
      historicalOperationActions: createHistoricalOperationActions(),
      historicalSectionDescription:
        'Ajoutez les versements puis les investissements correspondants pour garder les mouvements cohérents.',
      quickStartTitle: 'Démarrer avec une position initiale',
      title: 'Ajouter la position initiale',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    };
  }

  return {
    actionLabel: 'Ajouter une position initiale',
    afterFundingActionLabel: 'Ajouter un achat historique',
    afterFundingDescription:
      'Un versement est enregistré. Ajoutez maintenant l’achat du support, ou saisissez seulement la valeur actuelle si vous ne voulez pas détailler l’historique.',
    afterFundingDetail:
      'Ajoutez un autre versement seulement si plusieurs apports ont financé cet achat.',
    afterFundingOperationActions: createAfterFundingOperationActions(),
    afterFundingTitle: 'Versement enregistré, ajoutez la détention',
    afterFundingTransactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
    afterValuationDescription:
      'Votre première valorisation est enregistrée. Complétez l’historique quand vous voulez suivre le montant investi et la performance.',
    afterValuationDetail:
      'La position initiale évite de recréer tous les versements passés. Pour reconstituer l’historique, ajoutez les versements puis les achats correspondants.',
    afterValuationTitle: 'Historique de détention à compléter',
    description:
      'Ajoutez une position initiale pour démarrer vite, ou reconstituez les mouvements si vous voulez suivre les liquidités passées.',
    detail:
      'Pour reconstituer l’historique, ajoutez les versements puis les achats correspondants. Un achat seul peut rendre les liquidités négatives.',
    historicalOperationActions: createHistoricalOperationActions(),
    historicalSectionDescription:
      'Ajoutez les versements puis les achats correspondants pour garder des liquidités cohérentes.',
    quickStartTitle: 'Démarrer avec une position initiale',
    title: 'Ajouter la position initiale',
    transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
  };
}

function createHistoricalOperationActions(): AccountOnboardingHistoricalAction[] {
  return [
    {
      label: 'Ajouter un versement',
      prefillPosition: false,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    },
    {
      label: 'Ajouter un achat historique',
      prefillPosition: true,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
    },
  ];
}

function createBalanceHistoricalOperationActions(): AccountOnboardingHistoricalAction[] {
  return [
    {
      label: 'Ajouter un versement',
      prefillPosition: true,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
    },
    {
      label: 'Ajouter un retrait',
      prefillPosition: true,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.sell,
    },
    {
      label: 'Ajouter un intérêt',
      prefillPosition: true,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.dividend,
    },
  ];
}

function createTermDepositHistoricalOperationActions(): AccountOnboardingHistoricalAction[] {
  return [
    {
      label: 'Ajouter le versement initial',
      prefillPosition: true,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    },
    {
      label: 'Ajouter un intérêt reçu',
      prefillPosition: true,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.dividend,
    },
    {
      label: 'Ajouter un retrait',
      prefillPosition: true,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.sell,
    },
  ];
}

function createAfterFundingOperationActions(): AccountOnboardingHistoricalAction[] {
  return [
    {
      label: 'Ajouter un autre versement',
      prefillPosition: false,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    },
  ];
}

type AccountOnboardingHistoricalAction = {
  label: string;
  prefillPosition: boolean;
  transactionKind: PortfolioTransactionKind;
};
