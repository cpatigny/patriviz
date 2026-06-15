'use client';

/**
 * @fileoverview Account-detail onboarding card for newly created accounts.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import {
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
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { getAccountDetailSubjectCopy } from './account-detail-copy';
import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { AddPortfolioTransactionDialog } from './add-portfolio-transaction-dialog';
import { AddPortfolioValuationDialog } from './add-portfolio-valuation-dialog';
import { PortfolioImportDialog } from './portfolio-import-dialog';

type AccountOnboardingCardProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  canUsePortfolioImports?: boolean;
  currentPlan?: BillingPlan;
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

  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const hasPositions = positions.length > 0;
  const firstPositionWithoutHolding =
    positions.find((position) => position.hasHoldingHistory !== true) ?? null;
  const hasPositionsWithoutHolding = Boolean(firstPositionWithoutHolding);

  if (hasAnyValuationSnapshots && !hasPositionsWithoutHolding) {
    return null;
  }

  const nextStep = getAccountOnboardingNextStep({
    accountKind,
    hasAnyValuationSnapshots,
    hasPositions,
    hasPositionsWithoutHolding,
    singleBalance,
    subjectLabel: subjectCopy.singular,
  });

  return (
    <Card className="border-app-accent/35 px-6 py-6">
      <div className="max-w-2xl space-y-4">
        <div className="space-y-3">
          <CardLabel>Démarrage</CardLabel>
          <div className="space-y-2">
            <CardTitle size="lg">{nextStep.title}</CardTitle>
            <CardDescription>{nextStep.description}</CardDescription>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <AccountOnboardingActions
              accountId={accountId}
              accountKind={accountKind}
              accountOpenedAt={accountOpenedAt}
              canUsePortfolioImports={canUsePortfolioImports}
              currentPlan={currentPlan}
              firstPositionWithoutHolding={firstPositionWithoutHolding}
              hasAnyValuationSnapshots={hasAnyValuationSnapshots}
              hasPositions={hasPositions}
              nextStep={nextStep}
              onPositionCreated={onPositionCreated}
              onTransactionCreated={onTransactionCreated}
              onValuationsCreated={onValuationsCreated}
              positionLimitReached={positionLimitReached}
              positions={positions}
              singleBalance={singleBalance}
              transactionLimitReached={transactionLimitReached}
              valuationLimitReached={valuationLimitReached}
            />
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            {nextStep.detail}
          </p>
        </div>
      </div>
    </Card>
  );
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
      return null;
    }

    return (
      <>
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
      </>
    );
  }

  return (
    <>
      {firstPositionWithoutHolding ? (
        <>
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
        </>
      ) : null}
      {!hasAnyValuationSnapshots ? (
        <>
          <AddPortfolioValuationDialog
            accountId={accountId}
            accountKind={accountKind}
            accountOpenedAt={accountOpenedAt}
            currentPlan={currentPlan}
            onValuationsCreated={onValuationsCreated}
            positions={positions}
            title="Ajouter une première valorisation"
            triggerLabel={nextStep.valuationActionLabel}
            triggerVariant={
              firstPositionWithoutHolding ? 'secondary' : 'primary'
            }
            valuationLimitReached={valuationLimitReached}
          />
        </>
      ) : null}
      {firstPositionWithoutHolding ? (
        <PortfolioImportDialog
          accountId={accountId}
          canUsePortfolioImports={canUsePortfolioImports}
          currentPlan={currentPlan}
          triggerClassName="border border-border bg-transparent"
          triggerLabel="Importer un CSV"
          triggerVariant="surfaceGhost"
        />
      ) : null}
    </>
  );
}

function getAccountOnboardingNextStep({
  accountKind,
  hasAnyValuationSnapshots,
  hasPositions,
  hasPositionsWithoutHolding,
  singleBalance,
  subjectLabel,
}: {
  accountKind: PortfolioAccountKind;
  hasAnyValuationSnapshots: boolean;
  hasPositions: boolean;
  hasPositionsWithoutHolding: boolean;
  singleBalance: boolean;
  subjectLabel: string;
}) {
  if (!hasPositions) {
    return {
      description: singleBalance
        ? 'Ajoutez le solde actuel pour commencer le suivi de ce compte.'
        : `Ajoutez le premier ${subjectLabel} suivi dans ce compte.`,
      detail: singleBalance
        ? 'Le solde sert de base aux graphiques et aux montants affichés sur le tableau de bord.'
        : 'Un support peut être un titre, une poche crypto ou une ligne de liquidités selon le type de compte.',
      operationActionLabel: singleBalance
        ? 'Ajouter un solde'
        : 'Ajouter un support',
      title: singleBalance ? 'Ajouter le solde' : 'Ajouter la première ligne',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      valuationActionLabel: 'Valoriser seulement',
    };
  }

  if (hasPositionsWithoutHolding) {
    const operationCopy = getFirstOperationCopy(accountKind);

    return {
      description: hasAnyValuationSnapshots
        ? operationCopy.afterValuationDescription
        : operationCopy.description,
      detail: hasAnyValuationSnapshots
        ? operationCopy.afterValuationDetail
        : operationCopy.detail,
      operationActionLabel: operationCopy.actionLabel,
      title: operationCopy.title,
      transactionKind: operationCopy.transactionKind,
      valuationActionLabel: 'Valoriser seulement',
    };
  }

  return {
    description:
      'Ajoutez une première valeur pour faire apparaître ce compte dans le tableau de bord.',
    detail:
      'Cette valeur devient le point de départ du suivi. Vous pourrez ensuite compléter l’historique quand vous le souhaitez.',
    operationActionLabel: 'Ajouter une opération',
    title: 'Valoriser le compte',
    transactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
    valuationActionLabel: 'Ajouter une valorisation',
  };
}

function getFirstOperationCopy(accountKind: PortfolioAccountKind) {
  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'support') {
    return {
      actionLabel: 'Ajouter un versement',
      afterValuationDescription:
        'Ajoutez maintenant un versement ou un solde initial pour compléter l’historique.',
      afterValuationDetail:
        'Cela permet de suivre le montant investi et la performance.',
      description:
        'Ajoutez votre versement initial, ou valorisez seulement si vous voulez compléter l’historique plus tard.',
      detail: 'Cela permet de suivre le montant investi et la performance.',
      title: 'Ajouter le montant initial',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
    };
  }

  return {
    actionLabel: 'Ajouter un achat',
    afterValuationDescription:
      'Ajoutez maintenant un achat ou un solde initial pour compléter l’historique.',
    afterValuationDetail:
      'Cela permet de suivre la quantité détenue, le montant investi et la performance.',
    description:
      'Ajoutez votre achat initial, ou valorisez seulement si vous voulez compléter l’historique plus tard.',
    detail:
      'Cela permet de suivre la quantité détenue, le montant investi et la performance.',
    title: 'Ajouter la détention initiale',
    transactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
  };
}
