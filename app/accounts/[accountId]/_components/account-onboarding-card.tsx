'use client';

/**
 * @fileoverview Account-detail onboarding card for newly created accounts.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatusAlert } from '@/components/ui/status-alert';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { IMPORT_CSV_PLAN_NOTICE } from '@/lib/billing/billing-acquisition-copy';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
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
import { CircleHelp, ListChecks } from 'lucide-react';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@/components/ui/accordion';
import type { ReactNode } from 'react';

import { getAccountDetailSubjectCopy } from './account-detail-copy';
import { isAccountOnboardingPending } from './account-onboarding-state';
import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { AddPortfolioTransactionDialog } from './add-portfolio-transaction-dialog';
import { AddPortfolioValuationDialog } from './add-portfolio-valuation-dialog';
import { formatDateInputValue } from './portfolio-date-field';
import {
  PortfolioImportDialog,
  type PortfolioImportDialogProps,
} from './portfolio-import-dialog';

const ONBOARDING_PATH_QUICK = 'quick';
const ONBOARDING_PATH_HISTORICAL = 'historical';

type AccountOnboardingCardProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  canUsePortfolioImports?: boolean;
  currentPlan?: BillingPlan;
  hasFundingTransaction?: boolean;
  hasTermDepositContract?: boolean;
  initialValuationValuesByPositionId?: Record<string, string> | undefined;
  termDepositPrincipalAmount?: string | undefined;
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
  initialValuationValuesByPositionId,
  onPositionCreated,
  onTransactionCreated,
  onValuationsCreated,
  positionLimitReached = false,
  positions,
  readOnly,
  termDepositPrincipalAmount,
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
      <Card data-testid="account-onboarding" className="px-5 py-6 sm:px-6">
        <div className="max-w-3xl space-y-5">
          <AccountOnboardingHeader
            description="Le compte à terme a besoin de ses conditions contractuelles avant d’être suivi correctement."
            title="Compléter les conditions du compte à terme"
          />
          <AccountOnboardingChecklist
            title="Préparer le contrat"
            steps={[
              {
                label:
                  'Renseigner le capital placé, le taux annuel brut et la date d’échéance.',
                status: 'current',
              },
              {
                label:
                  'Ajouter la valeur visible sur votre relevé ou espace bancaire.',
                status: 'next',
              },
              {
                label:
                  'Ajouter les intérêts reçus, versements ou retraits si vous voulez l’historique.',
                status: 'next',
              },
            ]}
          />
          <AccountOnboardingGlossary
            items={[
              {
                description:
                  'Montant versé au départ dans le contrat, avant intérêts.',
                term: 'Capital placé',
              },
              {
                description:
                  'Montant réellement visible sur le relevé. C’est lui qui alimente le patrimoine total.',
                term: 'Valeur du compte',
              },
              {
                description:
                  'Date à laquelle le contrat arrive normalement à son terme.',
                term: 'Échéance',
              },
            ]}
          />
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
    <Card data-testid="account-onboarding" className="px-5 py-6 sm:px-6">
      <div className="max-w-3xl space-y-5">
        <AccountOnboardingHeader
          description={getAccountOnboardingHeaderDescription({
            accountKind,
            nextStep,
          })}
          guidance={getAccountOnboardingHeaderGuidance({
            accountKind,
            nextStep,
          })}
          recommended={nextStep.layout === 'initial-options'}
          title={getAccountOnboardingHeaderTitle({
            accountKind,
            nextStep,
          })}
        />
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
          initialValuationValuesByPositionId={
            initialValuationValuesByPositionId
          }
          nextStep={nextStep}
          onPositionCreated={onPositionCreated}
          onTransactionCreated={onTransactionCreated}
          onValuationsCreated={onValuationsCreated}
          positionLimitReached={positionLimitReached}
          positions={positions}
          singleBalance={onboardingState.singleBalance}
          termDepositPrincipalAmount={termDepositPrincipalAmount}
          transactionLimitReached={transactionLimitReached}
          valuationLimitReached={valuationLimitReached}
        />
        <AccountOnboardingGlossary
          items={getAccountOnboardingGlossary({
            accountKind,
            nextStep,
          })}
        />
      </div>
    </Card>
  );
}

type AccountOnboardingChecklistStep = {
  label: string;
  status: 'complete' | 'current' | 'next';
};

type AccountOnboardingGlossaryItem = {
  description: string;
  term: string;
};

function AccountOnboardingHeader({
  description,
  guidance,
  recommended,
  title,
}: {
  description: string;
  guidance?: string | undefined;
  recommended?: boolean | undefined;
  title: string;
}) {
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {recommended ? (
          <Badge size="status" variant="accent">
            Recommandé
          </Badge>
        ) : null}
        <CardTitle className="max-w-2xl text-pretty" size="lg">
          {title}
        </CardTitle>
        <CardDescription className="max-w-2xl">{description}</CardDescription>
      </div>
      {guidance ? (
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          {guidance}
        </p>
      ) : null}
    </div>
  );
}

function getAccountOnboardingHeaderTitle({
  accountKind,
  nextStep,
}: {
  accountKind: PortfolioAccountKind;
  nextStep: AccountOnboardingNextStep;
}) {
  if (nextStep.layout === 'initial-options') {
    return getQuickStartTitle(accountKind);
  }
  if (nextStep.layout === 'valuation') {
    return getValuationStepHeaderTitle(accountKind);
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit &&
    nextStep.layout === 'historical-continuation'
  ) {
    return 'Ajouter la valeur du compte à terme';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return 'Configurer cette assurance-vie';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Configurer ce compte à terme';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther) {
    return 'Configurer cette épargne bancaire';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return 'Configurer ce compte crypto';
  }

  return `Configurer ce ${PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind]}`;
}

function getAccountOnboardingHeaderDescription({
  accountKind,
  nextStep,
}: {
  accountKind: PortfolioAccountKind;
  nextStep: AccountOnboardingNextStep;
}) {
  if (nextStep.layout === 'initial-options') {
    return getQuickStartDescription(accountKind);
  }
  if (nextStep.layout === 'valuation') {
    return nextStep.description;
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit &&
    nextStep.layout === 'historical-continuation'
  ) {
    return 'Le versement initial est enregistré. Ajoutez maintenant la valeur visible sur votre banque pour afficher ce compte dans le patrimoine.';
  }

  if (nextStep.layout === 'historical-continuation') {
    return nextStep.description;
  }

  if (
    nextStep.layout === 'first-position' &&
    !isSingleBalancePortfolioAccountKind(accountKind) &&
    accountKind !== PORTFOLIO_ACCOUNT_KINDS.termDeposit
  ) {
    return getFirstPositionHeaderDescription(accountKind);
  }

  return getAccountSetupDescription(accountKind);
}

function getAccountSetupDescription(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Choisissez comment initialiser ce compte dans Patriviz : valeur actuelle ou historique des mouvements.';
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return 'Choisissez comment démarrer le suivi : solde actuel ou mouvements qui expliquent son évolution.';
  }

  if (behavior.presentationFamily === 'support') {
    return 'Choisissez comment démarrer le suivi : supports déjà détenus ou historique des versements et arbitrages.';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return 'Choisissez comment démarrer le suivi : actifs déjà détenus ou historique des achats et ventes.';
  }

  return 'Choisissez comment démarrer le suivi : positions déjà détenues ou historique des versements, achats et ventes.';
}

function getAccountOnboardingHeaderGuidance({
  accountKind,
  nextStep,
}: {
  accountKind: PortfolioAccountKind;
  nextStep: AccountOnboardingNextStep;
}) {
  if (nextStep.layout === 'valuation') {
    return getValuationStepHeaderGuidance(accountKind);
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit &&
    nextStep.layout === 'historical-continuation'
  ) {
    return 'Vous êtes dans le suivi historique : cette valeur complète le tableau de bord, puis vous pourrez ajouter les intérêts ou le retrait final si besoin.';
  }

  if (nextStep.layout === 'historical-continuation') {
    return undefined;
  }

  if (
    nextStep.layout === 'first-position' &&
    !isSingleBalancePortfolioAccountKind(accountKind) &&
    accountKind !== PORTFOLIO_ACCOUNT_KINDS.termDeposit
  ) {
    return undefined;
  }

  return undefined;
}

function getFirstPositionHeaderDescription(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return 'Ajoutez d’abord le premier actif à suivre dans ce compte.';
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'support') {
    return 'Ajoutez d’abord le premier support à suivre dans ce compte.';
  }

  return 'Ajoutez d’abord la première ligne à suivre dans ce compte.';
}

function getValuationStepHeaderTitle(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Ajouter la valeur du compte à terme';
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return 'Ajouter le solde relevé';
  }

  if (behavior.presentationFamily === 'support') {
    return 'Ajouter la valeur du support';
  }

  return 'Ajouter la première valorisation';
}

function getValuationStepHeaderGuidance(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Vous êtes dans le suivi historique : cette valeur complète le tableau de bord, puis vous pourrez ajouter les intérêts ou le retrait final si besoin.';
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return 'Il ne reste plus qu’une étape : le solde relevé est la valeur utilisée par le tableau de bord.';
  }

  if (behavior.presentationFamily === 'support') {
    return 'Il ne reste plus qu’une étape : cette valeur affiche le support dans le patrimoine, puis vous pourrez compléter l’historique si besoin.';
  }

  return 'Il ne reste plus qu’une étape : cette valorisation donne la valeur visible du compte, puis vous pourrez compléter l’historique si besoin.';
}

function AccountOnboardingChecklist({
  steps,
  title,
}: {
  steps: AccountOnboardingChecklistStep[];
  title: string;
}) {
  return (
    <section
      aria-label="Étapes de démarrage"
      className="border-y border-border py-4"
    >
      <div className="mb-3 flex items-center gap-2">
        <ListChecks
          aria-hidden="true"
          className="size-4 text-app-accent-soft"
        />
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.label} className="flex min-w-0 gap-3 md:pr-4">
            <span className="shrink-0 pt-0.5 text-sm font-semibold text-muted-foreground">
              {index + 1}.
            </span>
            <span className="block min-w-0 text-sm leading-6 text-muted-foreground">
              {step.label}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function AccountOnboardingGlossary({
  items,
}: {
  items: AccountOnboardingGlossaryItem[];
}) {
  return (
    <Accordion
      aria-label="Vocabulaire utile"
      className="border-t border-border pt-2"
    >
      <AccordionItem value="glossary">
        <AccordionTrigger className="min-h-11 justify-start gap-2 py-2 text-muted-foreground hover:text-foreground hover:no-underline">
          <CircleHelp
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          Comprendre les termes
        </AccordionTrigger>
        <AccordionContent>
          <dl className="space-y-3 pb-2 pt-2">
            {items.map((item) => (
              <div key={item.term} className="grid gap-1">
                <dt className="text-sm font-medium text-foreground">
                  {item.term}
                </dt>
                <dd className="text-sm leading-6 text-muted-foreground">
                  {item.description}
                </dd>
              </div>
            ))}
          </dl>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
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

function getAccountOnboardingGlossary({
  accountKind,
  nextStep,
}: {
  accountKind: PortfolioAccountKind;
  nextStep: AccountOnboardingNextStep;
}): AccountOnboardingGlossaryItem[] {
  const glossary = getAccountOnboardingGlossaryItems(accountKind);

  if (nextStep.layout === 'first-position') {
    return pickGlossaryItems(
      glossary,
      getFirstPositionGlossaryTerms(accountKind),
    );
  }

  if (nextStep.layout === 'valuation') {
    return pickGlossaryItems(glossary, getValuationGlossaryTerms(accountKind));
  }

  if (nextStep.layout === 'historical-continuation') {
    return pickGlossaryItems(
      glossary,
      getHistoricalContinuationGlossaryTerms(accountKind),
    );
  }

  return pickGlossaryItems(
    glossary,
    getInitialOptionsGlossaryTerms(accountKind),
  );
}

function getAccountOnboardingGlossaryItems(
  accountKind: PortfolioAccountKind,
): AccountOnboardingGlossaryItem[] {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return [
      {
        description:
          'Montant réellement visible sur le relevé. C’est lui qui alimente le patrimoine total.',
        term: 'Valeur du compte',
      },
      {
        description:
          'Dépôt, intérêt ou retrait saisi pour expliquer l’évolution du contrat.',
        term: 'Mouvement',
      },
    ];
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return [
      {
        description:
          'Montant utilisé pour démarrer l’historique des mouvements.',
        term: 'Solde de départ',
      },
      {
        description:
          'Montant indiqué par la banque à une date donnée. Patriviz l’utilise comme valeur affichée.',
        term: 'Solde relevé',
      },
      {
        description:
          'Versement, retrait ou intérêt qui explique pourquoi le solde évolue.',
        term: 'Mouvement',
      },
    ];
  }

  if (behavior.presentationFamily === 'support') {
    return [
      {
        description:
          'Fonds euros, unité de compte, FCPE ou poche d’épargne suivie dans le contrat.',
        term: 'Support',
      },
      {
        description:
          'Montant déjà placé sur un support quand vous commencez le suivi.',
        term: 'Position initiale',
      },
      {
        description:
          'Valeur réelle du support à une date donnée, souvent reprise depuis un relevé.',
        term: 'Valorisation',
      },
      {
        description:
          'Versement, retrait, arbitrage, intérêt, distribution ou frais.',
        term: 'Opération',
      },
    ];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return [
      {
        description:
          'Crypto suivie dans ce compte, par exemple Bitcoin ou Ethereum.',
        term: 'Actif',
      },
      {
        description:
          'Crypto-actif déjà détenu quand vous commencez le suivi, sans recréer tous les anciens achats.',
        term: 'Position initiale',
      },
      {
        description:
          'Quantité détenue pour cette crypto, par exemple 0,25 BTC ou 3,4 ETH.',
        term: 'Quantité',
      },
      {
        description:
          'Valeur de marché saisie à une date donnée pour mettre à jour le patrimoine.',
        term: 'Valorisation',
      },
      {
        description:
          'Montant moyen payé pour les titres ou cryptos encore détenus. Il sert à comparer la valeur actuelle et à estimer les plus-values.',
        term: 'Prix de revient',
      },
    ];
  }

  return [
    {
      description:
        'Titre, fonds, ETF, obligation, SCPI ou autre ligne suivie dans ce compte.',
      term: 'Ligne',
    },
    {
      description:
        'Titre ou ligne déjà détenue quand vous commencez le suivi, sans recréer tous les anciens achats.',
      term: 'Position initiale',
    },
    {
      description:
        'Nombre de titres détenus, par exemple 12 actions ou 8 parts d’ETF.',
      term: 'Quantité',
    },
    {
      description:
        'Valeur actuelle de la ligne à une date donnée, utilisée pour les graphiques et la performance.',
      term: 'Valorisation',
    },
    {
      description:
        'Montant moyen payé pour les titres ou cryptos encore détenus. Il sert à comparer la valeur actuelle et à estimer les plus-values.',
      term: 'Prix de revient',
    },
  ];
}

function pickGlossaryItems(
  glossary: AccountOnboardingGlossaryItem[],
  terms: string[],
) {
  const termsToKeep = new Set(terms);
  const items = glossary.filter((item) => termsToKeep.has(item.term));

  return items.length > 0 ? items : glossary.slice(0, 2);
}

function getFirstPositionGlossaryTerms(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return ['Valeur du compte'];
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return ['Solde relevé'];
  }

  if (behavior.presentationFamily === 'support') {
    return ['Support'];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return ['Actif'];
  }

  return ['Ligne'];
}

function getValuationGlossaryTerms(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return ['Valeur du compte'];
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return ['Solde relevé', 'Solde de départ'];
  }

  if (behavior.presentationFamily === 'support') {
    return ['Valorisation', 'Position initiale'];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return ['Valorisation', 'Quantité'];
  }

  return ['Valorisation', 'Quantité'];
}

function getInitialOptionsGlossaryTerms(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return ['Valeur du compte', 'Mouvement'];
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return ['Solde de départ', 'Solde relevé', 'Mouvement'];
  }

  if (behavior.presentationFamily === 'support') {
    return ['Position initiale', 'Valorisation', 'Opération'];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return ['Position initiale', 'Quantité', 'Prix de revient'];
  }

  return ['Position initiale', 'Valorisation', 'Prix de revient'];
}

function getHistoricalContinuationGlossaryTerms(
  accountKind: PortfolioAccountKind,
) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return ['Valeur du compte', 'Mouvement'];
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return ['Solde relevé', 'Mouvement'];
  }

  if (behavior.presentationFamily === 'support') {
    return ['Opération', 'Valorisation'];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return ['Quantité', 'Valorisation', 'Prix de revient'];
  }

  return ['Quantité', 'Valorisation', 'Prix de revient'];
}

type AccountOnboardingNextStep = ReturnType<
  typeof getAccountOnboardingNextStep
>;

/**
 * Gives the recommended onboarding action a clear visual priority while
 * keeping every existing alternative available on demand.
 */
function OnboardingNextStep({
  alternateActions,
  children,
}: {
  alternateActions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4">
      {children}
      {alternateActions ? (
        <Accordion>
          <AccordionItem value="alternatives">
            <AccordionTrigger className="min-h-11 gap-2 border-border bg-secondary/25 px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground hover:no-underline">
              Je préfère une autre méthode
            </AccordionTrigger>
            <AccordionContent className="pt-4 space-y-5">
              {alternateActions}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      ) : null}
    </div>
  );
}

function AccountOnboardingActions({
  accountId,
  accountKind,
  accountOpenedAt,
  canUsePortfolioImports,
  currentPlan,
  firstPositionWithoutHolding,
  hasAnyValuationSnapshots,
  hasPositions,
  initialValuationValuesByPositionId,
  nextStep,
  onPositionCreated,
  onTransactionCreated,
  onValuationsCreated,
  positionLimitReached,
  positions,
  singleBalance,
  termDepositPrincipalAmount,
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
  initialValuationValuesByPositionId?: Record<string, string> | undefined;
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
  termDepositPrincipalAmount?: string | undefined;
  transactionLimitReached: boolean;
  valuationLimitReached: boolean;
}) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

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
      <OnboardingNextStep
        alternateActions={
          <OnboardingImportDialog
            accountId={accountId}
            accountKind={accountKind}
            canUsePortfolioImports={canUsePortfolioImports}
            currentPlan={currentPlan}
            kind={PORTFOLIO_IMPORT_KINDS.positionsCsv}
            positionImportSubjectPlural={subjectCopy.plural}
            triggerLabel={`Importer des ${subjectCopy.plural}`}
          />
        }
      >
        <div className="space-y-4">
          <AddPortfolioPositionDialog
            accountId={accountId}
            accountKind={accountKind}
            currentPlan={currentPlan}
            onPositionCreated={onPositionCreated}
            positionLimitReached={positionLimitReached}
          />
          <p className="text-sm leading-6 text-muted-foreground">
            {nextStep.detail}
          </p>
        </div>
      </OnboardingNextStep>
    );
  }

  if (!firstPositionWithoutHolding) {
    const confirmableInitialValues = getConfirmableInitialValuationValues({
      accountKind,
      initialValuationValuesByPositionId,
      positions,
    });

    if (!hasAnyValuationSnapshots && confirmableInitialValues) {
      const confirmCopy = getConfirmableInitialValuationCopy(accountKind);

      return (
        <OnboardingNextStep
          alternateActions={renderOnboardingValuationDialog({
            accountId,
            accountKind,
            accountOpenedAt,
            currentPlan,
            onValuationsCreated,
            positions,
            title: confirmCopy.alternativeTitle,
            triggerLabel: confirmCopy.alternativeTriggerLabel,
            triggerVariant: 'secondary',
            valuationLimitReached,
          })}
        >
          <div className="space-y-4">
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              {confirmCopy.description}
            </p>
            {renderOnboardingValuationDialog({
              accountId,
              accountKind,
              accountOpenedAt,
              currentPlan,
              initialValuedAt: getReusableInitialValuationDate({
                accountOpenedAt,
                positions,
              }),
              initialValuesByPositionId: confirmableInitialValues,
              onValuationsCreated,
              positions,
              title: confirmCopy.reuseTitle,
              triggerLabel: confirmCopy.reuseTriggerLabel,
              triggerVariant: 'primary',
              valuationLimitReached,
            })}
            <p className="text-xs leading-5 text-muted-foreground">
              {confirmCopy.note}
            </p>
          </div>
        </OnboardingNextStep>
      );
    }

    return (
      <OnboardingNextStep>
        <div className="space-y-4">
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
      </OnboardingNextStep>
    );
  }

  if (nextStep.layout === 'historical-continuation') {
    const continuationOperationActions = getVisibleHistoricalOperationActions(
      nextStep.historicalOperationActions,
      'continuation',
      accountKind,
    );
    const isFundingContinuation =
      getPortfolioAccountBehavior(accountKind).presentationFamily !== 'balance';
    const continuationSecondaryActions =
      renderAccountOnboardingSecondaryActions({
        accountId,
        accountKind,
        canUsePortfolioImports,
        currentPlan,
        hasAnyValuationSnapshots,
      });
    const continuationAlternateActions =
      continuationOperationActions.length > 0 ||
      continuationSecondaryActions ? (
        <>
          {continuationOperationActions.map((action) => {
            const prefill = getTermDepositInitialOperationPrefill({
              accountKind,
              accountOpenedAt,
              action,
              termDepositPrincipalAmount,
            });

            return (
              <div key={action.transactionKind} className="space-y-2">
                <AddPortfolioTransactionDialog
                  accountId={accountId}
                  accountKind={accountKind}
                  accountOpenedAt={accountOpenedAt}
                  currentPlan={currentPlan}
                  initialAmount={prefill.amount}
                  initialDescription={prefill.description}
                  initialExecutedAt={prefill.executedAt}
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
                {isFundingContinuation &&
                action.transactionKind ===
                  PORTFOLIO_TRANSACTION_KINDS.cashDeposit ? (
                  <p className="text-sm leading-6 text-muted-foreground">
                    {nextStep.detail}
                  </p>
                ) : null}
              </div>
            );
          })}
          {continuationSecondaryActions}
        </>
      ) : undefined;

    return (
      <OnboardingNextStep alternateActions={continuationAlternateActions}>
        <section
          className="space-y-4"
          data-onboarding-path={ONBOARDING_PATH_HISTORICAL}
        >
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-foreground">
              {nextStep.historicalSectionTitle ?? 'Compléter l’historique'}
            </h3>
            <HistoricalContinuationDetail
              detail={nextStep.detail}
              shownWithDeposit={isFundingContinuation}
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {shouldUseValuationAsHistoricalPrimaryAction(
              accountKind,
              hasAnyValuationSnapshots,
            ) ? (
              renderOnboardingValuationDialog({
                accountId,
                accountKind,
                accountOpenedAt,
                currentPlan,
                onValuationsCreated,
                positions,
                title: getHistoricalPrimaryValuationTitle(accountKind),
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
          </div>
        </section>
      </OnboardingNextStep>
    );
  }

  return (
    <OnboardingNextStep
      alternateActions={
        <div className="divide-y divide-border border-y border-border md:grid md:grid-cols-2 md:divide-x md:divide-y-0">
          <section
            className="flex flex-col gap-5 py-5 md:pr-6"
            data-onboarding-path={ONBOARDING_PATH_HISTORICAL}
          >
            <div className="space-y-3">
              <Badge size="status" variant="surface">
                Saisie guidée
              </Badge>
              <h3 className="text-base font-semibold text-foreground">
                {getHistoricalSectionTitle(accountKind)}
              </h3>
              <p className="text-sm leading-6 text-muted-foreground">
                {nextStep.historicalSectionDescription}
              </p>
              <p className="text-sm leading-6 text-muted-foreground">
                <span className="font-medium text-foreground">Résultat :</span>{' '}
                {getHistoricalOutcome(accountKind)}
              </p>
            </div>
            <div className="mt-auto flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {getVisibleHistoricalOperationActions(
                nextStep.historicalOperationActions,
                'initial',
                accountKind,
              ).map((action) => {
                const prefill = getTermDepositInitialOperationPrefill({
                  accountKind,
                  accountOpenedAt,
                  action,
                  termDepositPrincipalAmount,
                });

                return (
                  <AddPortfolioTransactionDialog
                    key={action.transactionKind}
                    accountId={accountId}
                    accountKind={accountKind}
                    accountOpenedAt={accountOpenedAt}
                    currentPlan={currentPlan}
                    initialAmount={prefill.amount}
                    initialDescription={prefill.description}
                    initialExecutedAt={prefill.executedAt}
                    initialKind={action.transactionKind}
                    initialPositionId={
                      action.prefillPosition
                        ? firstPositionWithoutHolding.id
                        : ''
                    }
                    onTransactionCreated={onTransactionCreated}
                    positions={positions}
                    triggerLabel={getHistoricalInitialActionLabel(action)}
                    triggerStyle="secondary"
                    transactionLimitReached={transactionLimitReached}
                  />
                );
              })}
            </div>
          </section>
          {renderInitialOptionsImportMethod({
            accountId,
            accountKind,
            canUsePortfolioImports,
            currentPlan,
          })}
        </div>
      }
    >
      <section
        className="space-y-4"
        data-onboarding-path={ONBOARDING_PATH_QUICK}
      >
        <div className="space-y-3">
          <p className="text-sm leading-6 text-muted-foreground">
            <span className="font-medium text-foreground">Résultat :</span>{' '}
            {getQuickStartOutcome(accountKind)}
          </p>
        </div>
        {renderInitialOptionsQuickAction({
          accountId,
          accountKind,
          accountOpenedAt,
          currentPlan,
          firstPositionWithoutHolding,
          nextStep,
          onTransactionCreated,
          onValuationsCreated,
          positions,
          transactionLimitReached,
          valuationLimitReached,
        })}
      </section>
    </OnboardingNextStep>
  );
}

function renderOnboardingValuationDialog({
  accountId,
  accountKind,
  accountOpenedAt,
  currentPlan,
  initialValuedAt,
  initialValuesByPositionId,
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
  initialValuedAt?: string | undefined;
  initialValuesByPositionId?: Record<string, string> | undefined;
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  title: string;
  triggerLabel: string;
  triggerVariant: 'primary' | 'secondary';
  valuationLimitReached: boolean;
}) {
  return (
    <AddPortfolioValuationDialog
      accountId={accountId}
      accountKind={accountKind}
      accountOpenedAt={accountOpenedAt}
      currentPlan={currentPlan}
      description={getOnboardingValuationDialogDescription({
        accountKind,
        initialValuesByPositionId,
      })}
      initialValuedAt={initialValuedAt}
      initialValuesByPositionId={initialValuesByPositionId}
      isAccountOnboarding
      label={getOnboardingValuationDialogLabel(accountKind)}
      onValuationsCreated={onValuationsCreated}
      positions={positions}
      title={title}
      triggerLabel={triggerLabel}
      triggerVariant={triggerVariant}
      valuationLimitReached={valuationLimitReached}
    />
  );
}

function shouldUseValuationAsHistoricalPrimaryAction(
  accountKind: PortfolioAccountKind,
  hasAnyValuationSnapshots: boolean,
) {
  if (hasAnyValuationSnapshots) {
    return false;
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return true;
  }

  return (
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'balance'
  );
}

function getHistoricalPrimaryValuationTitle(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Ajouter la valeur du compte';
  }

  return 'Ajouter le solde relevé';
}

function getVisibleHistoricalOperationActions(
  actions: AccountOnboardingHistoricalAction[],
  context: 'continuation' | 'initial',
  accountKind: PortfolioAccountKind,
) {
  if (context === 'initial') {
    if (
      getPortfolioAccountBehavior(accountKind).presentationFamily === 'support'
    ) {
      return actions.slice(0, 2);
    }

    return actions.slice(0, 1);
  }

  return actions.slice(0, 1);
}

function renderInitialOptionsQuickAction({
  accountId,
  accountKind,
  accountOpenedAt,
  currentPlan,
  firstPositionWithoutHolding,
  nextStep,
  onTransactionCreated,
  onValuationsCreated,
  positions,
  transactionLimitReached,
  valuationLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  currentPlan: BillingPlan;
  firstPositionWithoutHolding: PortfolioPositionHoldingSummary;
  nextStep: AccountOnboardingNextStep;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  transactionLimitReached: boolean;
  valuationLimitReached: boolean;
}) {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit ||
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'balance' ||
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'support'
  ) {
    return renderOnboardingValuationDialog({
      accountId,
      accountKind,
      accountOpenedAt,
      currentPlan,
      onValuationsCreated,
      positions,
      title:
        accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit
          ? 'Ajouter la valeur du compte'
          : getPortfolioAccountBehavior(accountKind).presentationFamily ===
              'balance'
            ? 'Ajouter un solde relevé'
            : 'Ajouter la valeur du support',
      triggerLabel: nextStep.valuationActionLabel,
      triggerVariant: 'primary',
      valuationLimitReached,
    });
  }

  return (
    <AddPortfolioTransactionDialog
      accountId={accountId}
      accountKind={accountKind}
      accountOpenedAt={accountOpenedAt}
      currentPlan={currentPlan}
      initialKind={nextStep.transactionKind}
      initialPositionId={firstPositionWithoutHolding.id}
      onTransactionCreated={onTransactionCreated}
      positions={positions}
      triggerLabel={getQuickStartActionLabel()}
      transactionLimitReached={transactionLimitReached}
    />
  );
}

function getOnboardingValuationDialogDescription({
  accountKind,
  initialValuesByPositionId,
}: {
  accountKind: PortfolioAccountKind;
  initialValuesByPositionId: Record<string, string> | undefined;
}) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Saisissez le montant visible sur votre relevé ou espace bancaire. Cette valeur alimente le tableau de bord et les analyses.';
  }

  if (initialValuesByPositionId) {
    const presentationFamily =
      getPortfolioAccountBehavior(accountKind).presentationFamily;

    if (presentationFamily === 'support') {
      return 'Le montant initial est déjà renseigné. Vérifiez la date et le montant, puis enregistrez-le comme valeur du support pour afficher le compte dans le patrimoine.';
    }

    if (presentationFamily === 'balance') {
      return 'Le solde de départ est déjà renseigné. Vérifiez la date et le montant, puis enregistrez-le comme solde relevé pour afficher le compte dans le patrimoine.';
    }

    return 'La valeur saisie avec la position initiale est déjà renseignée. Vérifiez la date et le montant, puis enregistrez-la comme première valorisation.';
  }

  if (
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'balance'
  ) {
    return 'Saisissez le solde visible sur votre relevé ou espace bancaire. Cette valeur alimente le tableau de bord et les analyses.';
  }

  if (
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'support'
  ) {
    return 'Saisissez la valeur actuelle du support visible sur votre relevé ou espace bancaire. Cette valeur alimente le tableau de bord et les analyses.';
  }

  return undefined;
}

function getOnboardingValuationDialogLabel(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Valeur du compte';
  }

  return getPortfolioAccountBehavior(accountKind).presentationFamily ===
    'balance'
    ? 'Solde relevé'
    : getPortfolioAccountBehavior(accountKind).presentationFamily === 'support'
      ? 'Valeur du support'
      : undefined;
}

function getConfirmableInitialValuationValues({
  accountKind,
  initialValuationValuesByPositionId,
  positions,
}: {
  accountKind: PortfolioAccountKind;
  initialValuationValuesByPositionId: Record<string, string> | undefined;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return null;
  }

  if (positions.length === 0) {
    return null;
  }

  if (presentationFamily === 'balance' || presentationFamily === 'support') {
    const values = getInitialValuesByPositionIdFromHolding(positions);

    return Object.keys(values).length === positions.length ? values : null;
  }

  const values = getInitialValuesByPositionIdFromOpeningTransactions({
    initialValuationValuesByPositionId,
    positions,
  });

  return Object.keys(values).length === positions.length ? values : null;
}

function getConfirmableInitialValuationCopy(accountKind: PortfolioAccountKind) {
  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'support') {
    return {
      alternativeTitle: 'Ajouter une valeur du support',
      alternativeTriggerLabel: 'Saisir une autre valeur du support',
      description:
        'Le montant initial peut aussi servir de première valeur du support. Patriviz l’utilisera pour afficher ce support dans le patrimoine.',
      note: 'Choisissez une autre valeur seulement si votre relevé affiche déjà un montant différent.',
      reuseTitle: 'Réutiliser le montant initial',
      reuseTriggerLabel: 'Réutiliser ce montant',
    };
  }

  if (presentationFamily === 'position') {
    if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
      return {
        alternativeTitle: 'Ajouter une valorisation',
        alternativeTriggerLabel: 'Saisir une autre valorisation',
        description:
          'La valeur saisie avec la position initiale peut servir de première valorisation. Patriviz l’utilisera pour afficher cet actif dans le patrimoine.',
        note: 'Choisissez une autre valorisation seulement si votre relevé affiche déjà une valeur différente.',
        reuseTitle: 'Réutiliser la valeur initiale',
        reuseTriggerLabel: 'Réutiliser la valeur',
      };
    }

    return {
      alternativeTitle: 'Ajouter une valorisation',
      alternativeTriggerLabel: 'Saisir une autre valorisation',
      description:
        'La valeur saisie avec la position initiale peut servir de première valorisation. Patriviz l’utilisera pour afficher cette ligne dans le patrimoine.',
      note: 'Choisissez une autre valorisation seulement si votre relevé affiche déjà une valeur différente.',
      reuseTitle: 'Réutiliser la valeur initiale',
      reuseTriggerLabel: 'Réutiliser la valeur',
    };
  }

  return {
    alternativeTitle: 'Ajouter un solde relevé',
    alternativeTriggerLabel: 'Saisir un autre solde relevé',
    description:
      'Votre solde de départ peut aussi servir de premier solde relevé. Patriviz l’utilisera pour afficher la valeur du compte dans le patrimoine.',
    note: 'Choisissez un autre solde seulement si votre banque affiche déjà un montant différent.',
    reuseTitle: 'Réutiliser le solde de départ',
    reuseTriggerLabel: 'Réutiliser ce montant',
  };
}

function getReusableInitialValuationDate({
  accountOpenedAt,
  positions,
}: {
  accountOpenedAt?: string | undefined;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const latestHoldingTransactionAt = positions.reduce<Date | null>(
    (latestDate, position) => {
      if (!position.latestHoldingTransactionAt) {
        return latestDate;
      }

      if (!latestDate || position.latestHoldingTransactionAt > latestDate) {
        return position.latestHoldingTransactionAt;
      }

      return latestDate;
    },
    null,
  );

  return latestHoldingTransactionAt
    ? formatDateInputValue(latestHoldingTransactionAt)
    : accountOpenedAt;
}

function getInitialValuesByPositionIdFromHolding(
  positions: PortfolioPositionHoldingSummary[],
) {
  return Object.fromEntries(
    positions
      .filter(
        (position) =>
          position.holdingMetric === 'AMOUNT' &&
          position.hasHoldingHistory === true &&
          Number(position.holdingValue) > 0,
      )
      .map((position) => [position.id, position.holdingValue]),
  );
}

function getInitialValuesByPositionIdFromOpeningTransactions({
  initialValuationValuesByPositionId,
  positions,
}: {
  initialValuationValuesByPositionId: Record<string, string> | undefined;
  positions: PortfolioPositionHoldingSummary[];
}) {
  if (!initialValuationValuesByPositionId) {
    return {};
  }

  return Object.fromEntries(
    positions
      .map((position) => [
        position.id,
        initialValuationValuesByPositionId[position.id],
      ])
      .filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}

function getFirstValuationTitle(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Ajouter la valeur du compte';
  }

  if (
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'support'
  ) {
    return 'Ajouter la valeur du support';
  }

  return 'Ajouter une première valorisation';
}

function renderAccountOnboardingSecondaryActions({
  accountId,
  accountKind,
  canUsePortfolioImports,
  currentPlan,
  hasAnyValuationSnapshots,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
  hasAnyValuationSnapshots: boolean;
}) {
  const isSingleBalance =
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'balance';

  if (hasAnyValuationSnapshots) {
    return (
      <div className="pt-1">
        <OnboardingImportDialog
          accountId={accountId}
          accountKind={accountKind}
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
          Importez un fichier CSV si vous avez déjà préparé vos lignes,
          opérations ou valorisations.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <OnboardingImportDialog
          accountId={accountId}
          accountKind={accountKind}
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

function renderInitialOptionsImportMethod({
  accountId,
  accountKind,
  canUsePortfolioImports,
  currentPlan,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
}) {
  if (
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'balance'
  ) {
    return null;
  }

  return (
    <section className="flex flex-col gap-5 py-5 md:pl-6">
      <div className="space-y-3">
        <Badge size="status" variant="surface">
          Fichier déjà préparé
        </Badge>
        <h3 className="text-base font-semibold text-foreground">
          Importer un fichier CSV
        </h3>
        <p className="text-sm leading-6 text-muted-foreground">
          Ajoutez plusieurs positions, opérations ou valorisations depuis un
          fichier Patriviz.
        </p>
        <p className="text-sm leading-6 text-muted-foreground">
          <span className="font-medium text-foreground">Résultat :</span>{' '}
          plusieurs données sont ajoutées en une seule fois.
        </p>
      </div>
      <div className="mt-auto">
        <OnboardingImportDialog
          accountId={accountId}
          accountKind={accountKind}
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
        : `Ajouter un ${subjectLabel}`,
      quickStartTitle: singleBalance
        ? 'Démarrer avec un solde'
        : `Démarrer avec un ${subjectLabel}`,
      title: singleBalance ? 'Ajouter le solde' : 'Ajouter la première ligne',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      valuationActionLabel: 'Ajouter une valorisation',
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

  return getValuationOnboardingNextStep(accountKind);
}

function getValuationOnboardingNextStep(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return {
      description:
        'Le versement initial est enregistré. Ajoutez la valeur visible sur votre banque pour afficher ce compte dans le patrimoine.',
      detail:
        'Le versement initial explique le départ du contrat. La valeur du compte reste le montant utilisé pour le patrimoine et les analyses.',
      historicalOperationActions: [],
      historicalSectionDescription:
        'Ajoutez ensuite les intérêts ou le retrait final quand ils apparaissent sur votre relevé.',
      layout: 'valuation' as const,
      operationActionLabel: 'Ajouter un mouvement',
      quickStartTitle: 'Ajouter la valeur du compte',
      title: 'Ajouter la valeur du compte',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
      valuationActionLabel: 'Ajouter la valeur du compte',
    };
  }

  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'balance') {
    return {
      description:
        'Le solde de départ est enregistré. Ajoutez le solde relevé visible sur votre banque.',
      detail:
        'Le solde de départ explique les mouvements. Le solde relevé est la valeur utilisée pour le patrimoine et les analyses.',
      historicalOperationActions: [],
      historicalSectionDescription:
        'Ajoutez ensuite les versements, retraits ou intérêts quand vous voulez détailler l’historique.',
      layout: 'valuation' as const,
      operationActionLabel: 'Ajouter un mouvement',
      quickStartTitle: 'Ajouter le solde relevé',
      title: 'Ajouter le solde relevé',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
      valuationActionLabel: 'Ajouter un solde relevé',
    };
  }

  if (presentationFamily === 'support') {
    return {
      description:
        'Le montant initial ou l’investissement est enregistré. Ajoutez la valeur actuelle du support pour l’afficher dans votre patrimoine.',
      detail:
        'Cette valeur correspond au montant visible sur votre relevé. Vous pourrez compléter les versements, investissements ou sorties plus tard.',
      historicalOperationActions: [],
      historicalSectionDescription:
        'Reconstituez les mouvements passés si vous voulez suivre précisément l’historique.',
      layout: 'valuation' as const,
      operationActionLabel: 'Ajouter une opération',
      quickStartTitle: 'Ajouter la valeur du support',
      title: 'Ajouter la valeur du support',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
      valuationActionLabel: 'Ajouter la valeur du support',
    };
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return {
      description:
        'La détention crypto est enregistrée. Ajoutez une valorisation pour afficher sa valeur actuelle.',
      detail:
        'Cette valeur met à jour le patrimoine. Vous pourrez compléter les achats et ventes plus tard si besoin.',
      historicalOperationActions: [],
      historicalSectionDescription:
        'Reconstituez les mouvements passés si vous voulez suivre précisément l’historique.',
      layout: 'valuation' as const,
      operationActionLabel: 'Ajouter une opération',
      quickStartTitle: 'Démarrer avec une opération',
      title: 'Ajouter la première valorisation',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
      valuationActionLabel: 'Ajouter une valorisation',
    };
  }

  return {
    description:
      'La position est enregistrée. Ajoutez une valorisation pour afficher la valeur actuelle du compte.',
    detail:
      'Cette valeur met à jour le patrimoine. Vous pourrez compléter les achats, ventes ou revenus plus tard si besoin.',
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
    return 'Indiquez la valeur actuelle visible sur votre relevé, sans reconstituer tous les mouvements passés.';
  }

  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'balance') {
    return 'Indiquez le solde actuel visible sur votre relevé, sans reconstituer tous les mouvements passés.';
  }

  if (presentationFamily === 'support') {
    return 'Indiquez la valeur actuelle du support, sans reconstituer tous les mouvements passés.';
  }

  return 'Indiquez la quantité détenue et sa valeur actuelle. Vous confirmerez ensuite cette valeur comme première valorisation, sans reconstituer les mouvements passés.';
}

function getQuickStartTitle(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Commencer avec la valeur actuelle du compte';
  }

  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'balance') {
    return 'Commencer avec mon solde actuel';
  }

  if (presentationFamily === 'support') {
    return 'Commencer avec la valeur actuelle du support';
  }

  return 'Commencer avec ma situation actuelle';
}

function getQuickStartActionLabel() {
  return 'Ajouter ma première position';
}

function getQuickStartOutcome(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'le compte est visible dans votre patrimoine.';
  }

  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'balance') {
    return 'le compte apparaît dans votre patrimoine avec le solde visible sur votre banque.';
  }

  if (presentationFamily === 'support') {
    return 'le support apparaît dans votre patrimoine avec sa valeur actuelle.';
  }

  return 'votre patrimoine actuel sera suivi après confirmation de la première valorisation. La valeur saisie sera préremplie à cette étape. L’historique antérieur ne sera pas reconstitué.';
}

function getHistoricalOutcome(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'le compte est visible, avec le détail des mouvements en plus.';
  }

  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'balance') {
    return 'le solde de départ et les mouvements expliquent les variations entre deux soldes relevés.';
  }

  if (presentationFamily === 'support') {
    return 'le montant initial, les versements, arbitrages et retraits expliquent l’évolution du support.';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return 'les achats et ventes expliquent les quantités détenues et le prix de revient.';
  }

  return 'les versements, achats, ventes et revenus expliquent les liquidités et le prix de revient.';
}

function getHistoricalSectionTitle(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Reconstituer mon historique';
  }

  return 'Reconstituer mon historique';
}

function getHistoricalInitialActionLabel(
  action: AccountOnboardingNextStep['historicalOperationActions'][number],
) {
  return action.transactionKind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit
    ? 'Commencer par un versement'
    : action.label;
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
      valuationActionLabel: operationCopy.valuationActionLabel,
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
      valuationActionLabel: operationCopy.valuationActionLabel,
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
    valuationActionLabel: operationCopy.valuationActionLabel,
  };
}

/** Keeps deposit guidance beside its alternative action, not the primary buy. */
function HistoricalContinuationDetail({
  detail,
  shownWithDeposit,
}: {
  detail: string;
  shownWithDeposit: boolean;
}) {
  if (shownWithDeposit) return null;
  return <p className="text-sm leading-6 text-muted-foreground">{detail}</p>;
}

function getFirstPositionDetail(accountKind: PortfolioAccountKind) {
  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.per
  ) {
    return 'Un support correspond à une ligne du contrat : fonds euros, unité de compte, ETF, SCPI ou autre support indiqué sur votre relevé.';
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  ) {
    return 'Un support correspond à une ligne de votre plan d’épargne salariale : FCPE, fonds, ETF, SCPI ou autre support indiqué sur votre relevé.';
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pea ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.peaPme
  ) {
    return 'Une ligne correspond à un support détenu dans le plan : action, ETF, fonds ou autre instrument éligible.';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage) {
    return 'Une ligne correspond à un instrument détenu dans le compte : action, ETF, fonds, SCPI, obligation ou autre support.';
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return 'Un actif correspond à une crypto suivie dans ce compte.';
  }

  if (presentationFamily === 'support') {
    return 'Un support correspond à une ligne indiquée sur votre relevé.';
  }

  if (presentationFamily === 'balance') {
    return 'Ce compte est suivi comme un solde unique.';
  }

  return 'Un support correspond à une ligne suivie dans ce compte.';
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
          'Le versement initial est enregistré. Ajoutez la valeur visible sur votre banque pour afficher ce compte dans le patrimoine.',
        afterFundingDetail:
          'Le versement initial sert à retracer l’historique. Il ne met pas à jour la valeur affichée du compte.',
        afterFundingOperationActions: [],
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
          'Plus complet : ajoutez le dépôt, les intérêts ou le retrait final.',
        quickStartTitle: 'Ajouter la valeur du compte',
        title: 'Ajouter la valeur du compte',
        transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        valuationActionLabel: 'Ajouter la valeur du compte',
      };
    }

    return {
      actionLabel: 'Ajouter le solde de départ',
      afterFundingActionLabel: 'Ajouter le solde relevé',
      afterFundingDescription:
        'Le mouvement est enregistré. Ajoutez le solde relevé visible sur votre banque.',
      afterFundingDetail:
        'Le solde relevé est la valeur utilisée dans le patrimoine. Les mouvements expliquent seulement son évolution.',
      afterFundingOperationActions: [],
      afterFundingTitle: 'Mouvement enregistré',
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
      historicalOperationActions:
        createBalanceInitialHistoricalOperationActions(),
      historicalSectionDescription:
        'Ajoutez les versements, retraits et intérêts qui expliquent l’évolution du solde relevé.',
      quickStartTitle: 'Ajouter le solde relevé',
      title: 'Ajouter le solde de départ',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      valuationActionLabel: 'Ajouter le solde relevé',
    };
  }

  if (presentationFamily === 'support') {
    return {
      actionLabel: 'Ajouter le montant initial',
      afterFundingActionLabel: 'Ajouter un investissement',
      afterFundingDescription:
        'Le versement est enregistré. Ajoutez l’investissement correspondant sur le support.',
      afterFundingDetail:
        'Ajoutez un autre versement seulement si plusieurs apports ont financé cet investissement.',
      afterFundingOperationActions: createAfterFundingOperationActions(),
      afterFundingTitle: 'Versement enregistré, ajoutez l’investissement',
      afterFundingTransactionKind: PORTFOLIO_TRANSACTION_KINDS.buy,
      afterValuationDescription:
        'Votre première valorisation est enregistrée. Complétez l’historique quand vous voulez suivre le montant investi et la performance.',
      afterValuationDetail:
        'Le montant initial évite de recréer tous les versements passés. Pour reconstituer l’historique, ajoutez les versements puis les investissements correspondants.',
      afterValuationTitle: 'Historique du montant à compléter',
      description:
        'Ajoutez la valeur actuelle du support pour démarrer vite, ou reconstituez les mouvements si vous voulez détailler les versements et arbitrages passés.',
      detail:
        'Pour reconstituer l’historique, ajoutez les versements puis les investissements correspondants. Un investissement seul peut créer un écart dans les mouvements.',
      historicalOperationActions: createSupportHistoricalOperationActions(),
      historicalSectionDescription:
        'Ajoutez le montant initial, les versements ou les investissements correspondants pour garder les mouvements cohérents.',
      quickStartTitle: 'Ajouter la valeur du support',
      title: 'Ajouter le montant initial',
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      valuationActionLabel: 'Ajouter la valeur du support',
    };
  }

  return {
    actionLabel: 'Ajouter une position initiale',
    afterFundingActionLabel: 'Ajouter un achat historique',
    afterFundingDescription:
      'Le versement est enregistré. Ajoutez maintenant l’achat correspondant pour compléter l’historique.',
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
    valuationActionLabel: 'Ajouter une valorisation',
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

function createSupportHistoricalOperationActions(): AccountOnboardingHistoricalAction[] {
  return [
    {
      label: 'Ajouter le montant initial',
      prefillPosition: true,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    },
    {
      label: 'Retracer depuis un versement',
      prefillPosition: false,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    },
    {
      label: 'Ajouter un investissement',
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

function createBalanceInitialHistoricalOperationActions(): AccountOnboardingHistoricalAction[] {
  return [
    {
      label: 'Ajouter le solde de départ',
      prefillPosition: true,
      transactionKind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    },
    ...createBalanceHistoricalOperationActions(),
  ];
}

function createTermDepositHistoricalOperationActions(): AccountOnboardingHistoricalAction[] {
  return [
    {
      label: 'Utiliser le capital placé',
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

function getTermDepositInitialOperationPrefill({
  accountKind,
  accountOpenedAt,
  action,
  termDepositPrincipalAmount,
}: {
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  action: AccountOnboardingHistoricalAction;
  termDepositPrincipalAmount?: string | undefined;
}) {
  if (
    accountKind !== PORTFOLIO_ACCOUNT_KINDS.termDeposit ||
    action.transactionKind !== PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    !termDepositPrincipalAmount
  ) {
    return {
      amount: undefined,
      description: undefined,
      executedAt: undefined,
    };
  }

  return {
    amount: termDepositPrincipalAmount,
    description: 'Capital placé à l’ouverture',
    executedAt: accountOpenedAt,
  };
}

/** Shows import eligibility beside each onboarding import action. */
function OnboardingImportDialog(props: PortfolioImportDialogProps) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">{IMPORT_CSV_PLAN_NOTICE}</p>
      <PortfolioImportDialog {...props} />
    </div>
  );
}
