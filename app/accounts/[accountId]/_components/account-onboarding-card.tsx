'use client';

/**
 * @fileoverview Account-detail onboarding card for newly created accounts.
 */

import { BarChart3, LineChart } from 'lucide-react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { PORTFOLIO_IMPORT_KINDS } from '@/lib/constants/portfolio';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { getAccountDetailSubjectCopy } from './account-detail-copy';
import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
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
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  positionLimitReached?: boolean;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
};

/**
 * Guides the next action after account creation until the account has a value.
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
  onValuationsCreated,
  positionLimitReached = false,
  positions,
  readOnly,
}: AccountOnboardingCardProps) {
  if (readOnly || hasAnyValuationSnapshots) {
    return null;
  }

  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const hasPositions = positions.length > 0;
  const nextStep = getAccountOnboardingNextStep({
    hasPositions,
    singleBalance,
    subjectLabel: subjectCopy.singular,
  });
  const NextStepIcon = nextStep.Icon;

  return (
    <Card className="border-app-accent/35 px-6 py-6">
      <div className="max-w-2xl space-y-4">
        <div className="space-y-3">
          <CardLabel>Démarrage</CardLabel>
          <div className="space-y-2">
            <CardTitle size="lg">{nextStep.title}</CardTitle>
            <CardDescription>{nextStep.description}</CardDescription>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/25 px-4 py-3">
            <NextStepIcon
              aria-hidden="true"
              className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent"
            />
            <p className="text-sm leading-6 text-muted-foreground">
              {nextStep.detail}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          {hasPositions ? (
            <>
              <AddPortfolioValuationDialog
                accountId={accountId}
                accountKind={accountKind}
                accountOpenedAt={accountOpenedAt}
                currentPlan={currentPlan}
                onValuationsCreated={onValuationsCreated}
                positions={positions}
                title={nextStep.actionTitle}
                triggerLabel={nextStep.actionLabel}
              />
              <PortfolioImportDialog
                accountId={accountId}
                canUsePortfolioImports={canUsePortfolioImports}
                currentPlan={currentPlan}
                kind={PORTFOLIO_IMPORT_KINDS.valuationsCsv}
                triggerLabel="Importer des valorisations"
              />
            </>
          ) : singleBalance ? null : (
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
                triggerLabel="Importer des positions"
              />
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

function getAccountOnboardingNextStep({
  hasPositions,
  singleBalance,
  subjectLabel,
}: {
  hasPositions: boolean;
  singleBalance: boolean;
  subjectLabel: string;
}) {
  if (!hasPositions) {
    return {
      actionLabel: singleBalance ? 'Ajouter un solde' : 'Ajouter une position',
      actionTitle: singleBalance ? 'Ajouter un solde' : 'Ajouter une position',
      description: singleBalance
        ? 'Ajoutez le solde actuel pour commencer le suivi de ce compte.'
        : `Ajoutez le premier ${subjectLabel} suivi dans ce compte.`,
      detail: singleBalance
        ? 'Le solde sert de base aux graphiques et aux montants affichés sur le tableau de bord.'
        : 'Une position peut être un titre, un support, une poche crypto ou une ligne de liquidités selon le type de compte.',
      Icon: BarChart3,
      title: singleBalance ? 'Ajouter le solde' : 'Ajouter la première ligne',
    };
  }

  return {
    actionLabel: 'Ajouter une valorisation',
    actionTitle: 'Ajouter une première valorisation',
    description:
      'Ajoutez une première valeur pour faire apparaître ce compte dans le tableau de bord.',
    detail:
      'Cette valeur devient le point de départ du suivi. Vous pourrez ensuite compléter l’historique quand vous le souhaitez.',
    Icon: LineChart,
    title: 'Valoriser le compte',
  };
}
