'use client';

/**
 * @fileoverview Position tab UI for the account detail route.
 */

import {
  createContext,
  Fragment,
  useContext,
  useState,
  type ReactNode,
} from 'react';

import { ChevronDown } from 'lucide-react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { ResponsiveHelp } from '@/components/ui/help';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import {
  getPortfolioAccountBehavior,
  isSingleBalancePortfolioAccountKind,
} from '@/lib/portfolio/portfolio-account-behavior';
import { type PortfolioPositionMetricsSummary } from '@/lib/portfolio/portfolio-position-metrics';
import { getPortfolioPositionAssetTypeLabel } from '@/lib/portfolio/position-type-metadata';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import { getAccountDetailSubjectCopy } from './account-detail-copy';
import { AccountFrequentQuestionsDrawer } from './account-frequent-questions-drawer';
import { ACCOUNT_FAQ_TOPICS } from './account-frequent-questions-topics';
import {
  formatCurrency,
  formatDate,
  formatSignedCurrency,
} from './account-detail-formatters';
import {
  ACCOUNT_TABLE_COMPACT_ACTION_CELL_CLASS,
  ACCOUNT_TABLE_HEAD_CLASS,
  ACCOUNT_TABLE_LEADING_HEAD_CLASS,
  AccountTabEmptyState,
} from './account-detail-section-primitives';
import { ArchivePortfolioPositionButton } from './archive-portfolio-position-button';
import { MobileDataRow } from './mobile-data-row';
import { PositionAnnualPerformanceDialogTrigger } from './position-annual-performance-dialog-trigger';
import {
  formatPositionAverageCost,
  formatPositionFollowedValue,
  formatPositionInternalRateOfReturn,
  formatPositionOneYearInternalRateOfReturn,
  formatPositionReturn,
  formatPositionWeight,
  getSignedAmountClassName,
  isSoldOrClearedPosition,
} from './position-display-helpers';
import {
  DesktopPositionInformation,
  PositionPrimaryMetadata,
  PositionTypeMetadata,
  PositionTypeMetadataRows,
} from './position-metadata-display';
import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { PortfolioImportDialog } from './portfolio-import-dialog';
import { PortfolioPositionRowActions } from './portfolio-position-row-actions';
import {
  PositionStatusTabs,
  type PositionStatus,
} from './position-status-tabs';
import {
  PositionIndicatorResponsiveHelp,
  PositionIndicatorsHelpDrawer,
  type PositionIndicatorLabel,
} from './position-indicators-help-drawer';

const POSITION_FOLLOWED_LABEL = 'Quantité / investi';
const POSITION_FOLLOWED_HELP =
  'Quantité détenue pour les titres et cryptos, montant investi pour les supports suivis en euros.';
const POSITION_WEIGHT_HELP =
  'Part de la dernière valorisation du compte représentée par cette ligne, liquidités incluses.';
const POSITION_AVERAGE_COST_HELP =
  'Prix de revient unitaire moyen calculé sur la quantité encore détenue. Indisponible pour les supports suivis uniquement en montant.';
const POSITION_TWR_HELP =
  'Rendement pondéré par le temps. Il neutralise les apports et retraits pour comparer la performance du support.';
const POSITION_IRR_HELP =
  'Taux de rendement interne annualisé. Il tient compte du calendrier des achats, ventes, revenus et de la dernière valorisation. Non affiché sous un an d’historique.';
const POSITION_UNREALIZED_GAIN_HELP =
  'Gain ou perte potentiel si cette ligne était vendue aujourd’hui. La valeur nette est une estimation fiscale, hors frais futurs.';
const EMPTY_POSITION_METRICS = new Map<
  string,
  PortfolioPositionMetricsSummary
>();
const AccountOnboardingContext = createContext(false);

type PositionsSectionProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  canUsePortfolioImports?: boolean;
  currentPlan?: BillingPlan;
  currency: string;
  hasFundingTransaction?: boolean;
  isAccountOnboarding?: boolean;
  latestPositionValuations: ReadonlyMap<
    string,
    PortfolioPositionLatestValuationSummary
  >;
  onPositionCreated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positionMetrics?: ReadonlyMap<string, PortfolioPositionMetricsSummary>;
  positionLimitReached?: boolean;
  positions: PortfolioPositionHoldingSummary[];
  readOnly?: boolean;
  transactionLimitReached?: boolean;
};

/**
 * Renders account positions with latest valuations and lifecycle tabs.
 */
export function PositionsSection({
  accountId,
  accountKind,
  accountOpenedAt,
  canUsePortfolioImports = true,
  currentPlan = BILLING_PLANS.free,
  currency,
  hasFundingTransaction = false,
  isAccountOnboarding = false,
  latestPositionValuations,
  onPositionCreated,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  positionMetrics = EMPTY_POSITION_METRICS,
  positionLimitReached = false,
  positions,
  readOnly = false,
  transactionLimitReached = false,
}: PositionsSectionProps) {
  const [positionStatus, setPositionStatus] =
    useState<PositionStatus>('active');
  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const copy = getPositionsSectionCopy(subjectCopy.singular);
  const activePositions = positions.filter((position) => !position.isArchived);
  const archivedPositions = positions.filter((position) => position.isArchived);
  const activeEmptyState = getActivePositionEmptyState({
    copy,
    singleBalance,
    subjectCopy,
  });

  return (
    <AccountOnboardingContext.Provider value={isAccountOnboarding}>
      <section className="space-y-4">
        <div className="space-y-4">
          <PositionsSectionHeader
            status={positionStatus}
            singleBalance={singleBalance}
            count={activePositions.length}
            readOnly={readOnly}
            title={copy.activeSectionTitle}
          >
            <PositionImportAndCreateActions
              accountId={accountId}
              accountKind={accountKind}
              canUsePortfolioImports={canUsePortfolioImports}
              currentPlan={currentPlan}
              onPositionCreated={onPositionCreated}
              positionLimitReached={positionLimitReached}
              mobileLayout="fullWidth"
            />
          </PositionsSectionHeader>
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-start sm:justify-between">
            <PositionStatusTabs
              activeCount={activePositions.length}
              activeLabel={copy.activeTabLabel}
              archivedCount={archivedPositions.length}
              value={positionStatus}
              onValueChange={setPositionStatus}
            />
            <PositionsSectionTopicHelp
              accountKind={accountKind}
              singleBalance={singleBalance}
              showIndicators={
                positionStatus === 'active' && activePositions.length > 0
              }
            />
          </div>

          {positionStatus === 'active' ? (
            <div className="space-y-8">
              <div className="space-y-4">
                <PositionList
                  accountId={accountId}
                  accountKind={accountKind}
                  accountOpenedAt={accountOpenedAt}
                  currency={currency}
                  emptyDescription={activeEmptyState.description}
                  emptyLabel={copy.emptyActiveLabel}
                  emptyTitle={activeEmptyState.title}
                  latestPositionValuations={latestPositionValuations}
                  canUsePortfolioImports={canUsePortfolioImports}
                  currentPlan={currentPlan}
                  hasFundingTransaction={hasFundingTransaction}
                  positionMetrics={positionMetrics}
                  positionLimitReached={positionLimitReached}
                  positions={activePositions}
                  readOnly={readOnly}
                  singleBalance={singleBalance}
                  subjectCopy={subjectCopy}
                  subjectColumnLabel={subjectCopy.positionColumnLabel}
                  onPositionCreated={onPositionCreated}
                  onPositionDeleted={onPositionDeleted}
                  onPositionUpdated={onPositionUpdated}
                  onTransactionCreated={onTransactionCreated}
                  transactionLimitReached={transactionLimitReached}
                />
              </div>
            </div>
          ) : (
            <PositionList
              accountId={accountId}
              accountKind={accountKind}
              accountOpenedAt={accountOpenedAt}
              archived
              currency={currency}
              emptyDescription={copy.emptyArchivedDescription}
              emptyLabel="Archives"
              emptyTitle={copy.emptyArchivedTitle}
              latestPositionValuations={latestPositionValuations}
              canUsePortfolioImports={canUsePortfolioImports}
              currentPlan={currentPlan}
              hasFundingTransaction={hasFundingTransaction}
              positionMetrics={positionMetrics}
              positionLimitReached={positionLimitReached}
              positions={archivedPositions}
              readOnly={readOnly}
              singleBalance={singleBalance}
              subjectCopy={subjectCopy}
              subjectColumnLabel={subjectCopy.positionColumnLabel}
              transactionLimitReached={transactionLimitReached}
              onPositionUpdated={onPositionUpdated}
            />
          )}
        </div>
      </section>
    </AccountOnboardingContext.Provider>
  );
}

function PositionsSectionHeader({
  status,
  singleBalance,
  count,
  readOnly,
  title,
  children,
}: {
  status: PositionStatus;
  singleBalance: boolean;
  count: number;
  readOnly: boolean;
  title: string;
  children: ReactNode;
}) {
  if (status !== 'active' || singleBalance || count === 0) return null;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      {readOnly ? null : children}
    </div>
  );
}

function PositionsSectionTopicHelp({
  accountKind,
  singleBalance,
  showIndicators,
}: {
  accountKind: PortfolioAccountKind;
  singleBalance: boolean;
  showIndicators: boolean;
}) {
  if (singleBalance) {
    return null;
  }

  return (
    <Accordion className="w-full sm:w-auto">
      <AccordionItem value="help">
        <AccordionTrigger className="min-h-11 gap-2 px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground hover:no-underline">
          Aide sur les supports
        </AccordionTrigger>
        <AccordionContent>
          <div className="flex flex-col items-start gap-3 px-3 py-3">
            <AccountFrequentQuestionsDrawer
              accountKind={accountKind}
              initialTopic={ACCOUNT_FAQ_TOPICS.supports}
              trigger="Comprendre les supports"
            />
            {showIndicators ? <PositionIndicatorsHelpDrawer /> : null}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function PositionList({
  accountId,
  accountKind,
  accountOpenedAt,
  archived = false,
  currency,
  emptyDescription,
  emptyLabel,
  emptyTitle,
  latestPositionValuations,
  canUsePortfolioImports,
  currentPlan,
  hasFundingTransaction,
  onPositionCreated,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  transactionLimitReached,
  positionMetrics,
  positionLimitReached,
  positions,
  readOnly,
  singleBalance,
  subjectCopy,
  subjectColumnLabel,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  archived?: boolean;
  currency: string;
  emptyDescription: string;
  emptyLabel: string;
  emptyTitle: string;
  latestPositionValuations: ReadonlyMap<
    string,
    PortfolioPositionLatestValuationSummary
  >;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
  hasFundingTransaction: boolean;
  onPositionCreated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  transactionLimitReached: boolean;
  positionMetrics: ReadonlyMap<string, PortfolioPositionMetricsSummary>;
  positionLimitReached: boolean;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  singleBalance: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
  subjectColumnLabel: string;
}) {
  if (positions.length === 0) {
    return (
      <AccountTabEmptyState
        label={emptyLabel}
        title={emptyTitle}
        description={emptyDescription}
        action={
          readOnly || archived || singleBalance ? null : (
            <PositionImportAndCreateActions
              accountId={accountId}
              accountKind={accountKind}
              canUsePortfolioImports={canUsePortfolioImports}
              currentPlan={currentPlan}
              mobileLayout="fullWidth"
              onPositionCreated={onPositionCreated}
              positionLimitReached={positionLimitReached}
            />
          )
        }
      />
    );
  }

  const positionGroups = getVisiblePositionGroups({
    accountKind,
    positions,
    singleBalance,
  });

  return (
    <div className="space-y-4">
      {positionGroups.map((group) => (
        <section key={group.key} aria-label={group.title} className="space-y-2">
          <div className="flex flex-col gap-1 px-1 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground">
                {group.title}
              </h3>
              <p className="text-xs leading-5 text-muted-foreground">
                {group.description}
              </p>
            </div>
            <p className="text-xs whitespace-nowrap text-muted-foreground">
              {formatPositionCount(group.positions.length, subjectCopy)}
            </p>
          </div>

          <PositionGroupEntries
            accountId={accountId}
            accountKind={accountKind}
            accountOpenedAt={accountOpenedAt}
            archived={archived}
            currency={currency}
            hasFundingTransaction={hasFundingTransaction}
            latestPositionValuations={latestPositionValuations}
            positionMetrics={positionMetrics}
            positions={group.positions}
            readOnly={readOnly}
            referencePositions={positions}
            singleBalance={singleBalance}
            subjectCopy={subjectCopy}
            subjectColumnLabel={subjectColumnLabel}
            onPositionDeleted={onPositionDeleted}
            onPositionUpdated={onPositionUpdated}
            onTransactionCreated={onTransactionCreated}
            transactionLimitReached={transactionLimitReached}
          />
        </section>
      ))}
    </div>
  );
}

function PositionImportAndCreateActions({
  accountId,
  accountKind,
  canUsePortfolioImports,
  currentPlan,
  mobileLayout = 'inline',
  onPositionCreated,
  positionLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
  mobileLayout?: 'fullWidth' | 'inline';
  onPositionCreated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  positionLimitReached: boolean;
}) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

  return (
    <div
      className={cn(
        'gap-2',
        mobileLayout === 'fullWidth'
          ? 'flex w-full flex-col items-stretch sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end'
          : 'grid w-full grid-cols-2 items-stretch sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-end',
      )}
    >
      <PortfolioImportDialog
        accountId={accountId}
        accountKind={accountKind}
        canUsePortfolioImports={canUsePortfolioImports}
        triggerClassName="w-full sm:w-auto"
        currentPlan={currentPlan}
        kind={PORTFOLIO_IMPORT_KINDS.positionsCsv}
        positionImportSubjectPlural={subjectCopy.plural}
        triggerLabel={`Importer des ${subjectCopy.plural}`}
      />
      <AddPortfolioPositionDialog
        accountId={accountId}
        accountKind={accountKind}
        currentPlan={currentPlan}
        onPositionCreated={onPositionCreated}
        positionLimitReached={positionLimitReached}
        triggerClassName="w-full sm:w-auto"
      />
    </div>
  );
}

function PositionGroupEntries({
  accountId,
  accountKind,
  accountOpenedAt,
  archived,
  currency,
  hasFundingTransaction,
  latestPositionValuations,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  transactionLimitReached,
  positionMetrics,
  positions,
  readOnly,
  referencePositions,
  singleBalance,
  subjectCopy,
  subjectColumnLabel,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  archived: boolean;
  currency: string;
  hasFundingTransaction: boolean;
  latestPositionValuations: ReadonlyMap<
    string,
    PortfolioPositionLatestValuationSummary
  >;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  transactionLimitReached: boolean;
  positionMetrics: ReadonlyMap<string, PortfolioPositionMetricsSummary>;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  referencePositions: PortfolioPositionHoldingSummary[];
  singleBalance: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
  subjectColumnLabel: string;
}) {
  const [expandedDesktopPositionIds, setExpandedDesktopPositionIds] = useState<
    string[]
  >([]);
  const toggleDesktopPositionDetails = (positionId: string) => {
    setExpandedDesktopPositionIds((currentIds) =>
      currentIds.includes(positionId)
        ? currentIds.filter((currentId) => currentId !== positionId)
        : [...currentIds, positionId],
    );
  };

  if (singleBalance) {
    return (
      <div className="grid gap-3">
        {positions.map((position) => (
          <SingleBalancePositionCard
            key={position.id}
            accountKind={accountKind}
            archived={archived}
            currency={currency}
            hasFundingTransaction={hasFundingTransaction}
            latestValuation={latestPositionValuations.get(position.id) ?? null}
            position={position}
            readOnly={readOnly}
            subjectCopy={subjectCopy}
          />
        ))}
      </div>
    );
  }

  return (
    <>
      <PositionMobileEntries
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        archived={archived}
        currency={currency}
        hasFundingTransaction={hasFundingTransaction}
        latestPositionValuations={latestPositionValuations}
        onPositionDeleted={onPositionDeleted}
        onPositionUpdated={onPositionUpdated}
        onTransactionCreated={onTransactionCreated}
        positionMetrics={positionMetrics}
        positions={positions}
        readOnly={readOnly}
        referencePositions={referencePositions}
        singleBalance={singleBalance}
        subjectCopy={subjectCopy}
        transactionLimitReached={transactionLimitReached}
      />

      <PositionDesktopEntries
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        archived={archived}
        currency={currency}
        expandedPositionIds={expandedDesktopPositionIds}
        hasFundingTransaction={hasFundingTransaction}
        latestPositionValuations={latestPositionValuations}
        onPositionDeleted={onPositionDeleted}
        onPositionUpdated={onPositionUpdated}
        onPositionToggled={toggleDesktopPositionDetails}
        onTransactionCreated={onTransactionCreated}
        positionMetrics={positionMetrics}
        positions={positions}
        readOnly={readOnly}
        referencePositions={referencePositions}
        singleBalance={singleBalance}
        subjectCopy={subjectCopy}
        subjectColumnLabel={subjectColumnLabel}
        transactionLimitReached={transactionLimitReached}
      />
    </>
  );
}

function SingleBalancePositionCard({
  accountKind,
  archived,
  currency,
  hasFundingTransaction,
  latestValuation,
  position,
  readOnly,
  subjectCopy,
}: {
  accountKind: PortfolioAccountKind;
  archived: boolean;
  currency: string;
  hasFundingTransaction: boolean;
  latestValuation: PortfolioPositionLatestValuationSummary | null;
  position: PortfolioPositionHoldingSummary;
  readOnly: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
}) {
  const statementDifference = getStatementDifference(position, latestValuation);

  return (
    <section className="overflow-hidden rounded-[1.5rem] border border-border bg-card">
      <div className="grid gap-5 px-6 py-5 min-[52rem]:grid-cols-[minmax(0,1fr)_auto] min-[52rem]:items-start">
        <div className="min-w-0 space-y-2">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-app-text-subtle">
              Solde du compte
            </p>
            <h3 className="text-xl font-semibold tracking-tight text-foreground">
              {position.label}
            </h3>
          </div>
          <PositionPrimaryMetadata
            position={position}
            currency={currency}
            followedValueLabel="Total des opérations saisies"
          />
          <PositionSetupHint
            archived={archived}
            latestValuation={latestValuation}
            position={position}
            readOnly={readOnly}
            subjectCopy={subjectCopy}
          />
          <PositionChronologyHint
            archived={archived}
            latestValuation={latestValuation}
            position={position}
            readOnly={readOnly}
            subjectCopy={subjectCopy}
          />
          <PositionArchiveHint
            accountKind={accountKind}
            archived={archived}
            hasFundingTransaction={hasFundingTransaction}
            position={position}
            readOnly={readOnly}
            subjectCopy={subjectCopy}
          />
        </div>

        <div className="min-[52rem]:text-right">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-app-text-subtle">
            Solde relevé
          </p>
          {latestValuation ? (
            <div className="mt-2 space-y-1">
              <p className="font-mono text-3xl font-semibold tabular-nums text-foreground">
                {formatCurrency(latestValuation.value, currency)}
              </p>
              <p className="text-xs text-muted-foreground">
                Relevé le {formatDate(latestValuation.valuedAt)}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Aucun solde relevé
            </p>
          )}
        </div>
      </div>

      {statementDifference === null || statementDifference === 0 ? null : (
        <div className="border-t border-border px-6 py-4">
          <div className="rounded-lg bg-app-surface-raised/45 px-4 py-3">
            <div className="flex flex-col gap-1.5 min-[34rem]:flex-row min-[34rem]:items-center min-[34rem]:justify-between">
              <div className="space-y-1">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-app-text-subtle">
                  Écart avec les opérations saisies
                </p>
                <p className="text-xs text-muted-foreground">
                  Ajoutez le mouvement manquant ou corrigez le solde relevé si
                  votre banque affiche un autre montant.
                </p>
              </div>
              <p
                className={cn(
                  'font-mono text-sm font-semibold tabular-nums',
                  getSignedAmountClassName(statementDifference),
                )}
              >
                {formatSignedCurrency(statementDifference, currency)}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function getStatementDifference(
  position: PortfolioPositionHoldingSummary,
  latestValuation: PortfolioPositionLatestValuationSummary | null,
) {
  if (!latestValuation || position.holdingMetric !== 'AMOUNT') {
    return null;
  }

  if (position.hasHoldingHistory !== true) {
    return null;
  }

  const estimatedBalance = Number(position.holdingValue);
  const statementBalance = Number(latestValuation.value);

  if (
    !Number.isFinite(estimatedBalance) ||
    !Number.isFinite(statementBalance)
  ) {
    return null;
  }

  return statementBalance - estimatedBalance;
}

function PositionMobileEntries({
  accountId,
  accountKind,
  accountOpenedAt,
  archived,
  currency,
  hasFundingTransaction,
  latestPositionValuations,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  positionMetrics,
  positions,
  readOnly,
  referencePositions,
  singleBalance,
  subjectCopy,
  transactionLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  archived: boolean;
  currency: string;
  hasFundingTransaction: boolean;
  latestPositionValuations: ReadonlyMap<
    string,
    PortfolioPositionLatestValuationSummary
  >;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positionMetrics: ReadonlyMap<string, PortfolioPositionMetricsSummary>;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  referencePositions: PortfolioPositionHoldingSummary[];
  singleBalance: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
  transactionLimitReached: boolean;
}) {
  return (
    <div className="min-[75rem]:hidden">
      <Accordion multiple className="gap-3">
        {positions.map((position) => (
          <PositionMobileAccordionItem
            key={position.id}
            accountId={accountId}
            accountKind={accountKind}
            accountOpenedAt={accountOpenedAt}
            archived={archived}
            currency={currency}
            hasFundingTransaction={hasFundingTransaction}
            latestValuation={latestPositionValuations.get(position.id) ?? null}
            metrics={positionMetrics.get(position.id) ?? null}
            position={position}
            positions={referencePositions}
            readOnly={readOnly}
            singleBalance={singleBalance}
            subjectCopy={subjectCopy}
            onPositionDeleted={onPositionDeleted}
            onPositionUpdated={onPositionUpdated}
            onTransactionCreated={onTransactionCreated}
            transactionLimitReached={transactionLimitReached}
          />
        ))}
      </Accordion>
    </div>
  );
}

function PositionDesktopEntries({
  accountId,
  accountKind,
  accountOpenedAt,
  archived,
  currency,
  expandedPositionIds,
  hasFundingTransaction,
  latestPositionValuations,
  onPositionDeleted,
  onPositionUpdated,
  onPositionToggled,
  onTransactionCreated,
  positionMetrics,
  positions,
  readOnly,
  referencePositions,
  singleBalance,
  subjectCopy,
  subjectColumnLabel,
  transactionLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  archived: boolean;
  currency: string;
  expandedPositionIds: readonly string[];
  hasFundingTransaction: boolean;
  latestPositionValuations: ReadonlyMap<
    string,
    PortfolioPositionLatestValuationSummary
  >;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionToggled: (positionId: string) => void;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positionMetrics: ReadonlyMap<string, PortfolioPositionMetricsSummary>;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  referencePositions: PortfolioPositionHoldingSummary[];
  singleBalance: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
  subjectColumnLabel: string;
  transactionLimitReached: boolean;
}) {
  return (
    <div className="hidden min-[75rem]:block">
      <Table className="table-fixed">
        <PositionDesktopTableHeader
          readOnly={readOnly}
          singleBalance={singleBalance}
          subjectColumnLabel={subjectColumnLabel}
          subjectCopy={subjectCopy}
        />
        <TableBody>
          {positions.map((position) => (
            <PositionDesktopRow
              key={position.id}
              accountId={accountId}
              accountKind={accountKind}
              accountOpenedAt={accountOpenedAt}
              archived={archived}
              currency={currency}
              expanded={expandedPositionIds.includes(position.id)}
              hasFundingTransaction={hasFundingTransaction}
              latestValuation={
                latestPositionValuations.get(position.id) ?? null
              }
              metrics={positionMetrics.get(position.id) ?? null}
              onPositionDeleted={onPositionDeleted}
              onPositionToggled={onPositionToggled}
              onPositionUpdated={onPositionUpdated}
              onTransactionCreated={onTransactionCreated}
              position={position}
              readOnly={readOnly}
              referencePositions={referencePositions}
              singleBalance={singleBalance}
              subjectCopy={subjectCopy}
              transactionLimitReached={transactionLimitReached}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function PositionDesktopTableHeader({
  readOnly,
  singleBalance,
  subjectColumnLabel,
  subjectCopy,
}: {
  readOnly: boolean;
  singleBalance: boolean;
  subjectColumnLabel: string;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
}) {
  const subjectColumnWidthClass = singleBalance ? 'w-[55%]' : 'w-[27%]';
  const valuationColumnWidthClass = singleBalance ? 'w-[45%]' : 'w-[17%]';

  return (
    <TableHeader>
      <TableRow className="border-border hover:bg-transparent">
        <TableHead
          className={`${subjectColumnWidthClass} ${ACCOUNT_TABLE_LEADING_HEAD_CLASS}`}
        >
          {subjectColumnLabel}
        </TableHead>
        <TableHead
          className={`${valuationColumnWidthClass} ${ACCOUNT_TABLE_HEAD_CLASS} px-6 text-right`}
        >
          <div className="flex justify-end">
            <PositionColumnHelp
              label={singleBalance ? 'Solde relevé' : 'Valorisation'}
              description={
                singleBalance
                  ? 'Dernier solde saisi manuellement pour ce compte.'
                  : `${getPositionValuedHelp(subjectCopy.singular)} Le poids indique sa part dans la valorisation totale du compte.`
              }
            />
          </div>
        </TableHead>
        {singleBalance ? null : (
          <>
            <TableHead className={`w-[25%] ${ACCOUNT_TABLE_HEAD_CLASS} px-6`}>
              <PositionColumnHelp
                label="Plus-value latente"
                description={POSITION_UNREALIZED_GAIN_HELP}
              />
            </TableHead>
            <TableHead className={`w-[18%] ${ACCOUNT_TABLE_HEAD_CLASS} px-6`}>
              <PositionColumnHelp
                label="Performance"
                description="TWR et TRI calculés lorsque les flux et valorisations disponibles sont suffisants."
              />
            </TableHead>
          </>
        )}
        {readOnly || singleBalance ? null : (
          <TableHead
            className={`w-[8rem] ${ACCOUNT_TABLE_HEAD_CLASS} text-right`}
          >
            Actions
          </TableHead>
        )}
      </TableRow>
    </TableHeader>
  );
}

function PositionDesktopRow({
  accountId,
  accountKind,
  accountOpenedAt,
  archived,
  currency,
  expanded,
  hasFundingTransaction,
  latestValuation,
  metrics,
  onPositionDeleted,
  onPositionToggled,
  onPositionUpdated,
  onTransactionCreated,
  position,
  readOnly,
  referencePositions,
  singleBalance,
  subjectCopy,
  transactionLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  archived: boolean;
  currency: string;
  expanded: boolean;
  hasFundingTransaction: boolean;
  latestValuation: PortfolioPositionLatestValuationSummary | null;
  metrics: PortfolioPositionMetricsSummary | null;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionToggled: (positionId: string) => void;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  position: PortfolioPositionHoldingSummary;
  readOnly: boolean;
  referencePositions: PortfolioPositionHoldingSummary[];
  singleBalance: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
  transactionLimitReached: boolean;
}) {
  const detailsRowId = `position-details-${position.id}`;
  const desktopColumnSpan = getDesktopPositionColumnCount({
    readOnly,
    singleBalance,
  });

  return (
    <Fragment>
      <TableRow className="border-border">
        <TableCell className="px-6 py-4 whitespace-normal">
          <div className="space-y-1">
            <p className="font-medium text-foreground">{position.label}</p>
            <PositionPrimaryMetadata
              accountKind={accountKind}
              position={position}
              currency={currency}
            />
            <PositionSetupHint
              archived={archived}
              latestValuation={latestValuation}
              position={position}
              readOnly={readOnly}
              subjectCopy={subjectCopy}
            />
            <PositionChronologyHint
              archived={archived}
              latestValuation={latestValuation}
              position={position}
              readOnly={readOnly}
              subjectCopy={subjectCopy}
            />
            <PositionArchiveHint
              accountKind={accountKind}
              archived={archived}
              hasFundingTransaction={hasFundingTransaction}
              position={position}
              readOnly={readOnly}
              subjectCopy={subjectCopy}
            />
            <Button
              aria-controls={detailsRowId}
              aria-expanded={expanded}
              className={cn(
                'mt-2 border border-app-accent/30 bg-app-accent-muted/35 px-3 py-1 text-xs font-semibold text-app-accent-soft hover:border-app-accent/50 hover:bg-app-accent-muted/65 hover:text-foreground',
                expanded &&
                  'border-app-accent/55 bg-app-accent-muted/75 text-foreground',
              )}
              onClick={() => onPositionToggled(position.id)}
              size="sm"
              type="button"
              variant="surfaceGhost"
            >
              Détails
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-200',
                  expanded && 'rotate-180',
                )}
              />
            </Button>
          </div>
        </TableCell>
        <TableCell className="px-6 py-4 text-right">
          <DesktopValuationMetric
            currency={currency}
            latestValuation={latestValuation}
          />
        </TableCell>
        {singleBalance ? null : (
          <>
            <TableCell className="px-6 py-4">
              <DesktopUnrealizedGainMetric
                currency={currency}
                metrics={metrics}
              />
            </TableCell>
            <TableCell className="px-6 py-4">
              <DesktopPerformanceSummary metrics={metrics} />
            </TableCell>
          </>
        )}
        {readOnly || singleBalance ? null : (
          <TableCell
            className={cn(ACCOUNT_TABLE_COMPACT_ACTION_CELL_CLASS, 'px-6')}
          >
            <div className="flex min-w-[6.5rem] justify-end">
              {archived ? (
                <ArchivePortfolioPositionButton
                  accountId={accountId}
                  archived
                  onPositionUpdated={onPositionUpdated}
                  positionId={position.id}
                  positionLabel={position.label}
                />
              ) : (
                <div className="flex items-center gap-1.5">
                  <PositionAnnualPerformanceDialogTrigger
                    accountId={accountId}
                    currency={currency}
                    positionId={position.id}
                    positionLabel={position.label}
                  />
                  <PortfolioPositionRowActions
                    accountId={accountId}
                    accountKind={accountKind}
                    accountOpenedAt={accountOpenedAt}
                    onPositionDeleted={onPositionDeleted}
                    onPositionUpdated={onPositionUpdated}
                    onTransactionCreated={onTransactionCreated}
                    position={position}
                    positions={referencePositions}
                    transactionLimitReached={transactionLimitReached}
                  />
                </div>
              )}
            </div>
          </TableCell>
        )}
      </TableRow>
      <DesktopPositionDetailsRow
        accountId={accountId}
        colSpan={desktopColumnSpan}
        currency={currency}
        expanded={expanded}
        id={detailsRowId}
        metrics={metrics}
        position={position}
        singleBalance={singleBalance}
      />
    </Fragment>
  );
}

function PositionColumnHelp({
  description,
  label,
}: {
  description: string;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>{label}</span>
      <ResponsiveHelp label={label} description={description} />
    </span>
  );
}

function getDesktopPositionColumnCount({
  readOnly,
  singleBalance,
}: {
  readOnly: boolean;
  singleBalance: boolean;
}) {
  if (singleBalance) {
    return 2;
  }

  return readOnly ? 4 : 5;
}

function DesktopPositionDetailsRow({
  accountId,
  colSpan,
  currency,
  expanded,
  id,
  metrics,
  position,
  singleBalance,
}: {
  accountId: string;
  colSpan: number;
  currency: string;
  expanded: boolean;
  id: string;
  metrics: PortfolioPositionMetricsSummary | null;
  position: PortfolioPositionHoldingSummary;
  singleBalance: boolean;
}) {
  return (
    <TableRow
      aria-hidden={!expanded}
      inert={!expanded}
      className="border-border bg-background/25 hover:bg-background/25"
    >
      <TableCell colSpan={colSpan} className="px-0 py-0">
        <div
          id={id}
          aria-hidden={!expanded}
          inert={!expanded}
          className={cn(
            'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
            expanded
              ? 'grid-rows-[1fr] opacity-100'
              : 'grid-rows-[0fr] opacity-0',
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="px-6 py-5">
              <div
                className={cn(
                  'grid gap-5 text-sm',
                  singleBalance
                    ? 'min-[76rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]'
                    : 'min-[76rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1.35fr)]',
                )}
              >
                <DesktopDetailPanel title="Détention">
                  <DesktopHoldingMetric
                    currency={currency}
                    metrics={metrics}
                    position={position}
                  />
                </DesktopDetailPanel>
                {singleBalance ? null : (
                  <DesktopDetailPanel title="Indicateurs">
                    <dl className="grid gap-4 min-[90rem]:grid-cols-2">
                      <DesktopInternalRateOfReturnMetric metrics={metrics} />
                      <DesktopWeightMetric metrics={metrics} hidden={false} />
                    </dl>
                  </DesktopDetailPanel>
                )}
                <DesktopDetailPanel title="Informations">
                  <DesktopPositionInformation
                    position={position}
                    currency={currency}
                  />
                  {singleBalance ? null : (
                    <div className="border-t border-border/60 pt-3">
                      <PositionAnnualPerformanceDialogTrigger
                        accountId={accountId}
                        currency={currency}
                        positionId={position.id}
                        positionLabel={position.label}
                        triggerVariant="text"
                      />
                    </div>
                  )}
                </DesktopDetailPanel>
              </div>
            </div>
          </div>
        </div>
      </TableCell>
    </TableRow>
  );
}

function DesktopDetailPanel({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section className="space-y-3 rounded-lg bg-app-surface-raised/45 px-4 py-4">
      <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </h4>
      {children}
    </section>
  );
}

function DesktopHoldingMetric({
  currency,
  metrics,
  position,
}: {
  currency: string;
  metrics: PortfolioPositionMetricsSummary | null;
  position: PortfolioPositionHoldingSummary;
}) {
  return (
    <div className="mt-1.5 space-y-1">
      <p>{formatPositionFollowedValue(position, currency)}</p>
      {metrics?.averageCost === null ||
      metrics?.averageCost === undefined ? null : (
        <div className="space-y-0.5 text-xs font-normal text-muted-foreground">
          <div className="inline-flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5">
              PRU
              <IndicatorHelpTrigger label="PRU" />
            </span>
            <span className="font-mono tabular-nums text-muted-foreground">
              {formatPositionAverageCost(metrics, currency)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function DesktopValuationMetric({
  currency,
  latestValuation,
}: {
  currency: string;
  latestValuation: PortfolioPositionLatestValuationSummary | null;
}) {
  if (!latestValuation) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  return (
    <div className="space-y-1">
      <p className="font-mono text-sm font-medium tabular-nums text-foreground">
        {formatCurrency(latestValuation.value, currency)}
      </p>
      <p className="text-xs text-muted-foreground">
        {formatDate(latestValuation.valuedAt)}
      </p>
    </div>
  );
}

function DesktopUnrealizedGainMetric({
  currency,
  metrics,
}: {
  currency: string;
  metrics: PortfolioPositionMetricsSummary | null;
}) {
  if (metrics?.unrealizedGainLossAmount === null || !metrics) {
    return null;
  }

  return (
    <div className="space-y-1 pt-1 text-xs text-muted-foreground">
      <div className="inline-flex items-center gap-1.5">
        <span>Plus-value latente</span>
        <ResponsiveHelp
          label="Plus-value latente"
          description={POSITION_UNREALIZED_GAIN_HELP}
        />
      </div>
      <div className="space-y-0.5 border-l border-border/70 pl-2">
        <PositionUnrealizedGainLine
          currency={currency}
          label="Brut"
          rate={metrics.unrealizedGainLossRate}
          value={metrics.unrealizedGainLossAmount}
        />
        <PositionUnrealizedGainLine
          currency={currency}
          label="Net estimé"
          value={metrics.estimatedNetUnrealizedGainLossAmount}
        />
      </div>
    </div>
  );
}

function DesktopWeightMetric({
  hidden,
  metrics,
}: {
  hidden: boolean;
  metrics: PortfolioPositionMetricsSummary | null;
}) {
  if (hidden) {
    return null;
  }

  return (
    <div className="space-y-0.5 text-xs text-muted-foreground">
      <div className="inline-flex items-center gap-2">
        <dt className="inline-flex items-center gap-1.5">
          Poids
          <IndicatorHelpTrigger label="Poids" />
        </dt>
        <dd className="font-mono text-sm font-medium tabular-nums text-foreground">
          {formatPositionWeight(metrics)}
        </dd>
      </div>
    </div>
  );
}

function DesktopPerformanceSummary({
  metrics,
}: {
  metrics: PortfolioPositionMetricsSummary | null;
}) {
  return (
    <dl className="space-y-1 text-xs">
      <DesktopPerformanceMetric
        className="mb-1"
        label="TWR"
        value={formatPositionReturn(metrics?.timeWeightedReturn ?? null)}
      />
      <DesktopPerformanceMetric
        indicator="TRI"
        label="TRI annualisé"
        value={formatPositionInternalRateOfReturn(metrics)}
      />
    </dl>
  );
}

function DesktopInternalRateOfReturnMetric({
  metrics,
}: {
  metrics: PortfolioPositionMetricsSummary | null;
}) {
  return (
    <div className="space-y-0.5 mt-2">
      <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        <IndicatorHelpLabel label="TRI" text="TRI annualisé" />
      </dt>
      <dd className="space-y-0.5 border-l border-border/70 pl-2 text-xs">
        <PositionInternalRateOfReturnLine
          label="Depuis le début"
          value={formatPositionInternalRateOfReturn(metrics)}
        />
        <PositionInternalRateOfReturnLine
          label="12 derniers mois"
          value={formatPositionOneYearInternalRateOfReturn(metrics)}
        />
      </dd>
    </div>
  );
}

function PositionInternalRateOfReturnLine({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <span className="flex items-baseline justify-between gap-2">
      <span className="min-w-0 text-muted-foreground">{label}</span>
      <span className="shrink-0 font-mono text-sm font-medium tabular-nums text-foreground">
        {value}
      </span>
    </span>
  );
}

function PositionUnrealizedGainLine({
  currency,
  label,
  rate,
  value,
}: {
  currency: string;
  label: string;
  rate?: number | null;
  value: number | null;
}) {
  return (
    <span className="flex items-baseline justify-between gap-2">
      <span className="min-w-0 text-muted-foreground">{label}</span>
      <span
        className={cn(
          'inline-flex shrink-0 items-baseline gap-1.5 font-mono text-sm font-medium tabular-nums',
          getSignedAmountClassName(value),
        )}
      >
        <span>
          {value === null ? '—' : formatSignedCurrency(value, currency)}
        </span>
        {rate === null || rate === undefined ? null : (
          <span className="text-xs font-normal text-muted-foreground">
            {formatPositionReturn(rate)}
          </span>
        )}
      </span>
    </span>
  );
}

function DesktopPerformanceMetric({
  indicator,
  label,
  value,
  className,
}: {
  className?: string;
  indicator?: 'TWR' | 'TRI';
  label: 'TWR' | 'TRI annualisé';
  value: string;
}) {
  const helpIndicator = indicator ?? 'TWR';

  return (
    <div className={cn('space-y-0.5', className)}>
      <div className="inline-flex items-center gap-2">
        <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
          {label}
          <IndicatorHelpTrigger label={helpIndicator} />
        </dt>
        <dd className="font-mono text-sm font-medium tabular-nums text-foreground">
          {value}
        </dd>
      </div>
    </div>
  );
}

function IndicatorHelpLabel({
  label,
  text = label,
}: {
  label: PositionIndicatorLabel;
  text?: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>{text}</span>
      <IndicatorHelpTrigger label={label} />
    </span>
  );
}

function IndicatorHelpTrigger({ label }: { label: PositionIndicatorLabel }) {
  return <PositionIndicatorResponsiveHelp indicator={label} />;
}

type PositionGroupDefinition = {
  assetTypes: readonly PortfolioPositionHoldingSummary['assetType'][];
  description: string;
  key: string;
  title: string;
};

const POSITION_GROUP_DEFINITIONS: readonly PositionGroupDefinition[] = [
  {
    assetTypes: [
      PORTFOLIO_POSITION_ASSET_TYPES.stock,
      PORTFOLIO_POSITION_ASSET_TYPES.etf,
    ],
    description: 'Actions et ETF suivis en quantité.',
    key: 'listed',
    title: 'Titres cotés',
  },
  {
    assetTypes: [
      PORTFOLIO_POSITION_ASSET_TYPES.fund,
      PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
      PORTFOLIO_POSITION_ASSET_TYPES.sicav,
      PORTFOLIO_POSITION_ASSET_TYPES.fcp,
      PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
    ],
    description: 'Fonds, OPCVM, SICAV, FCP et fonds euros suivis en montant.',
    key: 'funds',
    title: 'Fonds et supports',
  },
  {
    assetTypes: [PORTFOLIO_POSITION_ASSET_TYPES.scpi],
    description:
      'SCPI et supports immobiliers avec prix de souscription ou de retrait.',
    key: 'real-estate',
    title: 'Immobilier papier',
  },
  {
    assetTypes: [PORTFOLIO_POSITION_ASSET_TYPES.bond],
    description: 'Lignes obligataires avec nominal, coupon et échéance.',
    key: 'bonds',
    title: 'Obligations',
  },
  {
    assetTypes: [PORTFOLIO_POSITION_ASSET_TYPES.crypto],
    description: 'Supports crypto avec réseau et plateforme.',
    key: 'crypto',
    title: 'Crypto-actifs',
  },
  {
    assetTypes: [
      PORTFOLIO_POSITION_ASSET_TYPES.cash,
      PORTFOLIO_POSITION_ASSET_TYPES.other,
    ],
    description: 'Liquidités manuelles et supports atypiques.',
    key: 'other',
    title: 'Autres et liquidités',
  },
];

function getVisiblePositionGroups({
  accountKind,
  positions,
  singleBalance,
}: {
  accountKind: PortfolioAccountKind;
  positions: PortfolioPositionHoldingSummary[];
  singleBalance: boolean;
}) {
  if (singleBalance) {
    return [
      {
        assetTypes: [PORTFOLIO_POSITION_ASSET_TYPES.cash],
        description:
          'Solde bancaire suivi avec ses versements, retraits et intérêts.',
        key: 'balance',
        positions,
        title: 'Solde du compte',
      },
    ];
  }

  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  return POSITION_GROUP_DEFINITIONS.map((group) => {
    const visibleGroup =
      presentationFamily === 'support' && group.key === 'other'
        ? {
            ...group,
            description: 'Supports atypiques suivis dans ce compte.',
            title: 'Autres supports',
          }
        : group;

    return {
      ...visibleGroup,
      positions: positions.filter((position) =>
        visibleGroup.assetTypes.includes(position.assetType),
      ),
    };
  }).filter((group) => group.positions.length > 0);
}

function getPositionsSectionCopy(subject: string) {
  if (subject === 'solde') {
    return {
      activeSectionTitle: 'Solde du compte',
      activeTabLabel: 'Solde',
      emptyActiveDescription:
        'Ce type de compte se suit avec un solde unique. Le solde doit être créé automatiquement ou importé avant de saisir des mouvements et soldes relevés.',
      emptyActiveLabel: 'Solde',
      emptyActiveTitle: 'Aucun solde configuré',
      emptyArchivedDescription:
        "Les soldes archivés apparaîtront ici lorsqu'ils ne sont plus suivis mais que leur historique doit rester consultable.",
      emptyArchivedTitle: 'Aucun solde archivé',
    };
  }

  if (subject === 'support') {
    return {
      activeSectionTitle: 'Supports suivis',
      activeTabLabel: 'Supports',
      emptyActiveDescription:
        'Ajoutez un premier support pour commencer à suivre le contenu de ce compte.',
      emptyActiveLabel: 'Supports',
      emptyActiveTitle: 'Aucun support suivi pour le moment',
      emptyArchivedDescription:
        "Les supports archivés apparaîtront ici lorsqu'ils ne sont plus suivis mais que leur historique doit rester consultable.",
      emptyArchivedTitle: 'Aucun support archivé',
    };
  }

  if (subject === 'actif') {
    return {
      activeSectionTitle: 'Actifs suivis',
      activeTabLabel: 'Actifs',
      emptyActiveDescription:
        'Ajoutez un premier actif pour commencer à suivre le contenu de ce compte crypto.',
      emptyActiveLabel: 'Actifs',
      emptyActiveTitle: 'Aucun actif suivi pour le moment',
      emptyArchivedDescription:
        "Les actifs archivés apparaîtront ici lorsqu'ils ne sont plus suivis mais que leur historique doit rester consultable.",
      emptyArchivedTitle: 'Aucun actif archivé',
    };
  }

  return {
    activeSectionTitle: 'Supports suivis',
    activeTabLabel: 'Suivies',
    emptyActiveDescription:
      "Ajoutez un premier support pour commencer à suivre le contenu de ce compte d'investissement.",
    emptyActiveLabel: 'Supports',
    emptyActiveTitle: 'Aucun support suivi pour le moment',
    emptyArchivedDescription:
      "Les supports archivés apparaîtront ici lorsqu'ils ne sont plus suivis mais que leur historique doit rester consultable.",
    emptyArchivedTitle: 'Aucun support archivé',
  };
}

function getActivePositionEmptyState({
  copy,
  singleBalance,
  subjectCopy,
}: {
  copy: ReturnType<typeof getPositionsSectionCopy>;
  singleBalance: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
}) {
  if (singleBalance) {
    return {
      description:
        subjectCopy.singular === 'valeur'
          ? "Ce compte à terme se suit avec une valeur unique. La valeur doit être créée automatiquement ou importée avant de saisir des mouvements et l'historique des valeurs."
          : 'Ce type de compte se suit avec un solde unique. Le solde doit être créé automatiquement ou importé avant de saisir des mouvements et soldes relevés.',
      title:
        subjectCopy.singular === 'valeur'
          ? 'Aucune valeur configurée'
          : 'Aucun solde configuré',
    };
  }

  return {
    description: copy.emptyActiveDescription,
    title: copy.emptyActiveTitle,
  };
}

function formatPositionCount(
  count: number,
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>,
) {
  return `${count} ${count > 1 ? subjectCopy.plural : subjectCopy.singular}`;
}

function PositionMobileAccordionItem({
  accountId,
  accountKind,
  accountOpenedAt,
  archived,
  currency,
  hasFundingTransaction,
  latestValuation,
  metrics,
  position,
  positions,
  readOnly,
  singleBalance,
  subjectCopy,
  transactionLimitReached,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  archived: boolean;
  currency: string;
  hasFundingTransaction: boolean;
  latestValuation: PortfolioPositionLatestValuationSummary | null;
  metrics: PortfolioPositionMetricsSummary | null;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  position: PortfolioPositionHoldingSummary;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  singleBalance: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
  transactionLimitReached: boolean;
}) {
  return (
    <AccordionItem
      value={position.id}
      className="overflow-hidden rounded-xl border border-border bg-card px-4 py-4 not-last:border-b-border"
    >
      <div className="space-y-4">
        <PositionMobileHeader
          accountId={accountId}
          accountKind={accountKind}
          accountOpenedAt={accountOpenedAt}
          archived={archived}
          currency={currency}
          hasFundingTransaction={hasFundingTransaction}
          latestValuation={latestValuation}
          onPositionDeleted={onPositionDeleted}
          onPositionUpdated={onPositionUpdated}
          onTransactionCreated={onTransactionCreated}
          position={position}
          positions={positions}
          readOnly={readOnly}
          singleBalance={singleBalance}
          subjectCopy={subjectCopy}
          transactionLimitReached={transactionLimitReached}
        />
        <div className="border-t border-border/60 pt-3">
          <MobilePositionMetrics
            currency={currency}
            latestValuation={latestValuation}
            metrics={metrics}
            position={position}
            singleBalance={singleBalance}
            subjectCopy={subjectCopy}
          />
        </div>
      </div>

      <div className="mt-4 border-t border-border/60 pt-3">
        <AccordionTrigger className="w-auto rounded-md px-0 py-0 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground hover:no-underline">
          {`Détails du ${subjectCopy.singular}`}
        </AccordionTrigger>
      </div>

      <PositionMobileDetails
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        archived={archived}
        currency={currency}
        hasFundingTransaction={hasFundingTransaction}
        onPositionDeleted={onPositionDeleted}
        onPositionUpdated={onPositionUpdated}
        onTransactionCreated={onTransactionCreated}
        position={position}
        positions={positions}
        readOnly={readOnly}
        singleBalance={singleBalance}
        transactionLimitReached={transactionLimitReached}
      />
    </AccordionItem>
  );
}

type PositionMobileActionProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  archived: boolean;
  currency: string;
  hasFundingTransaction: boolean;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  position: PortfolioPositionHoldingSummary;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  singleBalance: boolean;
  transactionLimitReached: boolean;
};

function PositionMobileHeader({
  accountId,
  accountKind,
  accountOpenedAt,
  archived,
  currency,
  hasFundingTransaction,
  latestValuation,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  position,
  positions,
  readOnly,
  singleBalance,
  subjectCopy,
  transactionLimitReached,
}: PositionMobileActionProps & {
  latestValuation: PortfolioPositionLatestValuationSummary | null;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <h3 className="text-base font-medium text-foreground">
          {position.label}
        </h3>
        <PositionTypeMetadata position={position} currency={currency} />
        <PositionSetupHint
          archived={archived}
          latestValuation={latestValuation}
          position={position}
          readOnly={readOnly}
          subjectCopy={subjectCopy}
        />
        <PositionChronologyHint
          archived={archived}
          latestValuation={latestValuation}
          position={position}
          readOnly={readOnly}
          subjectCopy={subjectCopy}
        />
        <PositionArchiveHint
          accountKind={accountKind}
          archived={archived}
          hasFundingTransaction={hasFundingTransaction}
          position={position}
          readOnly={readOnly}
          subjectCopy={subjectCopy}
        />
      </div>
      {readOnly || singleBalance ? null : (
        <div className="shrink-0">
          {archived ? (
            <ArchivePortfolioPositionButton
              accountId={accountId}
              archived
              onPositionUpdated={onPositionUpdated}
              positionId={position.id}
              positionLabel={position.label}
            />
          ) : (
            <div className="flex items-center gap-1.5">
              <PositionAnnualPerformanceDialogTrigger
                accountId={accountId}
                currency={currency}
                positionId={position.id}
                positionLabel={position.label}
              />
              <PortfolioPositionRowActions
                accountId={accountId}
                accountKind={accountKind}
                accountOpenedAt={accountOpenedAt}
                onPositionDeleted={onPositionDeleted}
                onPositionUpdated={onPositionUpdated}
                onTransactionCreated={onTransactionCreated}
                position={position}
                positions={positions}
                showManagementActions={false}
                showTransactionShortcuts
                transactionLimitReached={transactionLimitReached}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PositionMobileDetails({
  accountId,
  accountKind,
  accountOpenedAt,
  archived,
  currency,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  position,
  positions,
  readOnly,
  singleBalance,
  transactionLimitReached,
}: PositionMobileActionProps) {
  return (
    <AccordionContent className="pt-4">
      <dl className="space-y-3">
        <MobileDataRow
          label="Type"
          value={
            <span className="text-sm text-muted-foreground">
              {getPortfolioPositionAssetTypeLabel(
                position.assetType,
                accountKind,
              )}
            </span>
          }
        />
        {position.symbol ? (
          <MobileDataRow
            label="Symbole"
            value={
              <span className="text-sm text-muted-foreground">
                {position.symbol}
              </span>
            }
          />
        ) : null}
        {position.isin ? (
          <MobileDataRow
            label="ISIN"
            value={
              <span className="text-sm text-muted-foreground">
                {position.isin}
              </span>
            }
          />
        ) : null}
        <PositionTypeMetadataRows position={position} currency={currency} />
        {readOnly || archived || singleBalance ? null : (
          <MobileDataRow
            label="Actions"
            value={
              <PortfolioPositionRowActions
                accountId={accountId}
                accountKind={accountKind}
                accountOpenedAt={accountOpenedAt}
                layout="inline"
                onPositionDeleted={onPositionDeleted}
                onPositionUpdated={onPositionUpdated}
                onTransactionCreated={onTransactionCreated}
                position={position}
                positions={positions}
                showManagementActions
                showTransactionShortcuts={false}
                transactionLimitReached={transactionLimitReached}
              />
            }
          />
        )}
      </dl>
    </AccordionContent>
  );
}

function getMobilePositionMetricCopy(
  singleBalance: boolean,
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>,
) {
  if (singleBalance) {
    return {
      followedHelp:
        'Solde estimé depuis les versements, retraits et intérêts saisis.',
      followedLabel: 'Solde estimé',
      valuedHelp: 'Dernier solde relevé saisi pour ce compte.',
      valuedLabel: 'Solde relevé',
    };
  }

  return {
    followedHelp: POSITION_FOLLOWED_HELP,
    followedLabel: POSITION_FOLLOWED_LABEL,
    valuedHelp: getPositionValuedHelp(subjectCopy.singular),
    valuedLabel: 'Valorisé',
  };
}

function MobilePositionMetrics({
  currency,
  latestValuation,
  metrics,
  position,
  singleBalance,
  subjectCopy,
}: {
  currency: string;
  latestValuation: PortfolioPositionLatestValuationSummary | null;
  metrics: PortfolioPositionMetricsSummary | null;
  position: PortfolioPositionHoldingSummary;
  singleBalance: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
}) {
  const metricCopy = getMobilePositionMetricCopy(singleBalance, subjectCopy);

  return (
    <dl className="grid gap-3 text-sm">
      <MobileMetricBlock
        description={metricCopy.followedHelp}
        label={metricCopy.followedLabel}
        value={formatPositionFollowedValue(position, currency)}
      />
      <MobileMetricBlock
        description={metricCopy.valuedHelp}
        label={metricCopy.valuedLabel}
        value={
          latestValuation ? (
            <span className="space-y-1">
              <span className="block font-mono text-sm font-medium tabular-nums text-foreground">
                {formatCurrency(latestValuation.value, currency)}
              </span>
              <span className="block text-xs text-muted-foreground">
                {formatDate(latestValuation.valuedAt)}
              </span>
            </span>
          ) : (
            '—'
          )
        }
      />
      {singleBalance ? null : (
        <>
          <MobileMetricBlock
            description={POSITION_UNREALIZED_GAIN_HELP}
            label="Plus-value latente"
            value={
              <span className="block space-y-0.5">
                <PositionUnrealizedGainLine
                  currency={currency}
                  label="Brut"
                  rate={metrics?.unrealizedGainLossRate ?? null}
                  value={metrics?.unrealizedGainLossAmount ?? null}
                />
                <PositionUnrealizedGainLine
                  currency={currency}
                  label="Net estimé"
                  value={metrics?.estimatedNetUnrealizedGainLossAmount ?? null}
                />
              </span>
            }
          />
          <MobileMetricBlock
            description={POSITION_WEIGHT_HELP}
            indicator="Poids"
            label="Poids"
            value={formatPositionWeight(metrics)}
          />
          <MobileMetricBlock
            description={POSITION_AVERAGE_COST_HELP}
            indicator="PRU"
            label="PRU"
            value={formatPositionAverageCost(metrics, currency)}
          />
          <MobileMetricBlock
            description={POSITION_TWR_HELP}
            indicator="TWR"
            label="TWR"
            value={formatPositionReturn(metrics?.timeWeightedReturn ?? null)}
          />
          <MobileMetricBlock
            description={POSITION_IRR_HELP}
            indicator="TRI"
            label="TRI annualisé"
            value={
              <span className="block space-y-0.5 border-l border-border/70 pl-2">
                <PositionInternalRateOfReturnLine
                  label="Depuis le début"
                  value={formatPositionInternalRateOfReturn(metrics)}
                />
                <PositionInternalRateOfReturnLine
                  label="12 derniers mois"
                  value={formatPositionOneYearInternalRateOfReturn(metrics)}
                />
              </span>
            }
          />
        </>
      )}
    </dl>
  );
}

function MobileMetricBlock({
  description,
  indicator,
  label,
  value,
}: {
  description: string;
  indicator?: 'Poids' | 'PRU' | 'TWR' | 'TRI';
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-3 first:border-t-0 first:pt-0">
      <dt className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <span>{label}</span>
        {indicator ? (
          <IndicatorHelpTrigger label={indicator} />
        ) : (
          <ResponsiveHelp label={label} description={description} />
        )}
      </dt>
      <dd className="shrink-0 text-right font-medium text-foreground">
        {value}
      </dd>
    </div>
  );
}

function PositionArchiveHint({
  accountKind,
  archived,
  hasFundingTransaction,
  position,
  readOnly,
  subjectCopy,
}: {
  accountKind: PortfolioAccountKind;
  archived: boolean;
  hasFundingTransaction: boolean;
  position: PortfolioPositionHoldingSummary;
  readOnly: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
}) {
  const isAccountOnboarding = useContext(AccountOnboardingContext);

  if (archived || readOnly || !isSoldOrClearedPosition(position)) {
    return null;
  }

  if (
    !position.hasHoldingHistory &&
    (isSingleBalancePortfolioAccountKind(accountKind) ||
      (getPortfolioAccountBehavior(accountKind).presentationFamily ===
        'support' &&
        position.holdingMetric === 'AMOUNT'))
  ) {
    return null;
  }

  if (isAccountOnboarding && position.hasHoldingHistory !== true) {
    return null;
  }

  const description = formatArchiveHint({
    hasFundingTransaction,
    position,
    subject: subjectCopy.singular,
  });

  if (!position.hasHoldingHistory) {
    return (
      <StatusAlert
        className="mt-2 rounded-lg px-2.5 py-2 text-xs"
        description={description}
        variant="info"
      />
    );
  }

  return <p className="text-xs text-app-warning-text">{description}</p>;
}

function formatArchiveHint({
  hasFundingTransaction,
  position,
  subject,
}: {
  hasFundingTransaction: boolean;
  position: PortfolioPositionHoldingSummary;
  subject: string;
}) {
  if (!position.hasHoldingHistory) {
    const subjectLabel = getDemonstrativeSubjectLabel(subject);

    if (hasFundingTransaction) {
      return position.holdingMetric === 'AMOUNT'
        ? `${subjectLabel} a une valorisation, mais aucun montant investi enregistré. Ajoutez l’investissement historique correspondant pour compléter le suivi.`
        : `${subjectLabel} a une valorisation, mais aucune détention enregistrée. Ajoutez un achat historique pour suivre la quantité détenue et le montant investi.`;
    }

    return position.holdingMetric === 'AMOUNT'
      ? `${subjectLabel} a une valorisation, mais aucun montant investi enregistré. Ajoutez un versement ou une position initiale pour compléter le suivi.`
      : `${subjectLabel} a une valorisation, mais aucune détention enregistrée. Ajoutez un achat ou une position initiale pour suivre la quantité détenue et le montant investi.`;
  }

  return `${capitalize(subject)} soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.`;
}

function PositionSetupHint({
  archived,
  latestValuation,
  position,
  readOnly,
  subjectCopy,
}: {
  archived: boolean;
  latestValuation: PortfolioPositionLatestValuationSummary | null;
  position: PortfolioPositionHoldingSummary;
  readOnly: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
}) {
  const isAccountOnboarding = useContext(AccountOnboardingContext);
  const hasLatestValuation = Boolean(latestValuation);
  const hasHoldingHistory = position.hasHoldingHistory === true;
  const hasHoldingChangeAfterLatestValuation =
    hasPositionHoldingChangeAfterLatestValuation(position, latestValuation);
  const holdingValue = Number(position.holdingValue);

  if (
    archived ||
    readOnly ||
    hasPositionChronologyHint(position, latestValuation)
  ) {
    return null;
  }

  if (hasHoldingHistory) {
    if (holdingValue <= 0) {
      return null;
    }

    if (hasLatestValuation && !hasHoldingChangeAfterLatestValuation) {
      return null;
    }

    return (
      <StatusAlert
        className="mt-2 rounded-lg px-2.5 py-2 text-xs"
        description={getPositionMissingValuationHintDescription({
          hasStaleValuation: hasLatestValuation,
          subject: subjectCopy.singular,
        })}
        variant="info"
      />
    );
  }

  if (position.hasLinkedHistory && !isAccountOnboarding) {
    return null;
  }

  if (holdingValue !== 0) {
    return null;
  }

  return (
    <StatusAlert
      className="mt-2 rounded-lg px-2.5 py-2 text-xs"
      description={getPositionSetupHintDescription({
        hasLatestValuation,
        subject: subjectCopy.singular,
      })}
      variant="info"
    />
  );
}

function PositionChronologyHint({
  archived,
  latestValuation,
  position,
  readOnly,
  subjectCopy,
}: {
  archived: boolean;
  latestValuation: PortfolioPositionLatestValuationSummary | null;
  position: PortfolioPositionHoldingSummary;
  readOnly: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
}) {
  if (
    archived ||
    readOnly ||
    !latestValuation ||
    position.hasHoldingHistory !== true ||
    position.valuationBeforeFirstHoldingTransaction !== true
  ) {
    return null;
  }

  return (
    <StatusAlert
      className="mt-2 rounded-lg px-2.5 py-2 text-xs"
      description={`Une valorisation existe avant le premier achat enregistré pour ${getPositionSubjectReference(subjectCopy.singular)}. Vérifiez les dates ou ajoutez l’achat manquant.`}
      variant="info"
    />
  );
}

function hasPositionHoldingChangeAfterLatestValuation(
  position: PortfolioPositionHoldingSummary,
  latestValuation: PortfolioPositionLatestValuationSummary | null,
) {
  if (!latestValuation) {
    return false;
  }

  if (
    position.latestHoldingTransactionAt &&
    position.latestHoldingTransactionAt <= latestValuation.valuedAt
  ) {
    return false;
  }

  if (position.holdingChangeAfterLatestValuation !== undefined) {
    return position.holdingChangeAfterLatestValuation;
  }

  return Boolean(
    position.latestHoldingTransactionAt &&
    position.latestHoldingTransactionAt > latestValuation.valuedAt,
  );
}

function hasPositionChronologyHint(
  position: PortfolioPositionHoldingSummary,
  latestValuation: PortfolioPositionLatestValuationSummary | null,
) {
  return Boolean(
    latestValuation &&
    position.hasHoldingHistory === true &&
    position.valuationBeforeFirstHoldingTransaction === true,
  );
}

function getPositionSetupHintDescription({
  hasLatestValuation,
  subject,
}: {
  hasLatestValuation: boolean;
  subject: string;
}) {
  if (subject === 'solde') {
    if (hasLatestValuation) {
      return 'Une valorisation est déjà enregistrée. Ajoutez un solde initial ou une opération pour compléter le suivi du solde.';
    }

    return 'Ajoutez un solde initial, une opération ou une valorisation pour commencer le suivi de ce solde.';
  }

  if (hasLatestValuation) {
    return 'Une valorisation est déjà enregistrée. Ajoutez un achat ou une position initiale pour compléter la détention suivie.';
  }

  return `Ajoutez un achat, une position initiale ou une valorisation pour commencer le suivi de ${getPositionSubjectReference(subject)}.`;
}

function getPositionMissingValuationHintDescription({
  hasStaleValuation,
  subject,
}: {
  hasStaleValuation: boolean;
  subject: string;
}) {
  if (hasStaleValuation) {
    if (subject === 'solde') {
      return 'Opération enregistrée depuis le dernier solde relevé. Ajoutez un nouveau solde relevé pour mettre à jour ce compte dans le patrimoine.';
    }

    if (subject === 'actif') {
      return 'Opération enregistrée depuis la dernière valorisation. Ajoutez une nouvelle valorisation pour mettre à jour cet actif dans le patrimoine et les analyses.';
    }

    return 'Opération enregistrée depuis la dernière valorisation. Ajoutez une nouvelle valorisation pour mettre à jour ce support dans le patrimoine et les analyses.';
  }

  if (subject === 'solde') {
    return 'Solde de départ enregistré. Ajoutez le solde relevé actuel pour afficher ce compte dans votre patrimoine.';
  }

  if (subject === 'actif') {
    return 'Détention enregistrée. Ajoutez maintenant une valorisation pour afficher cet actif dans le patrimoine et les analyses.';
  }

  return 'Montant investi enregistré. Ajoutez maintenant une valorisation pour afficher ce support dans le patrimoine et les analyses.';
}

function getPositionValuedHelp(subject: string) {
  if (subject === 'support') {
    return 'Dernière valeur saisie manuellement pour ce support.';
  }

  return `Dernière valeur saisie manuellement pour ${getPositionSubjectReference(subject)}.`;
}

function getDemonstrativeSubjectLabel(subject: string) {
  if (subject === 'actif') {
    return 'Cet actif';
  }

  if (subject === 'solde') {
    return 'Ce solde';
  }

  return 'Ce support';
}

function getPositionSubjectReference(subject: string) {
  if (subject === 'actif') {
    return 'cet actif';
  }

  if (subject === 'solde') {
    return 'ce solde';
  }

  return 'ce support';
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
