'use client';

/**
 * @fileoverview Position tab UI for the account detail route.
 */

import { Fragment, useState, type ReactNode } from 'react';

import { ChevronDown } from 'lucide-react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { ResponsiveHelp } from '@/components/ui/help';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { tabsListVariants, tabsTriggerVariants } from '@/components/ui/tabs';
import {
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_POSITION_ASSET_TYPE_LABELS,
} from '@/lib/constants/portfolio';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import { calculatePortfolioPositionAnnualPerformance } from '@/lib/portfolio/portfolio-annual-performance';
import { type PortfolioPositionMetricsSummary } from '@/lib/portfolio/portfolio-position-metrics';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import { getAccountDetailSubjectCopy } from './account-detail-copy';
import {
  formatCurrency,
  formatDate,
  formatQuantity,
  formatSignedCurrency,
} from './account-detail-formatters';
import {
  ACCOUNT_TABLE_COMPACT_ACTION_CELL_CLASS,
  ACCOUNT_TABLE_HEAD_CLASS,
  ACCOUNT_TABLE_LEADING_HEAD_CLASS,
  AccountTabEmptyState,
} from './account-detail-section-primitives';
import { AccountPositionValuationChart } from './account-position-valuation-chart';
import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { ArchivePortfolioPositionButton } from './archive-portfolio-position-button';
import { MobileDataRow } from './mobile-data-row';
import { PositionAnnualPerformanceDialog } from './position-annual-performance-dialog';
import { PortfolioPositionRowActions } from './portfolio-position-row-actions';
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
const POSITION_WEIGHT_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});
const POSITION_RETURN_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  signDisplay: 'exceptZero',
  style: 'percent',
});
const EMPTY_POSITION_METRICS = new Map<
  string,
  PortfolioPositionMetricsSummary
>();

type PositionsSectionProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountValuationTimeline: PortfolioAccountValuationTimelinePoint[];
  currency: string;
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
  positions: PortfolioPositionHoldingSummary[];
  readOnly?: boolean;
  transactions?: PortfolioTransactionSummary[];
  valuationSnapshots?: PortfolioValuationSnapshotSummary[];
};

/**
 * Renders account positions with latest valuations and lifecycle tabs.
 */
export function PositionsSection({
  accountId,
  accountKind,
  accountValuationTimeline,
  currency,
  latestPositionValuations,
  onPositionCreated,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  positionMetrics = EMPTY_POSITION_METRICS,
  positions,
  readOnly = false,
  transactions = [],
  valuationSnapshots = [],
}: PositionsSectionProps) {
  const [positionStatus, setPositionStatus] = useState<'active' | 'archived'>(
    'active',
  );
  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const copy = getPositionsSectionCopy(subjectCopy.singular);
  const activePositions = positions.filter((position) => !position.isArchived);
  const archivedPositions = positions.filter((position) => position.isArchived);

  return (
    <section className="space-y-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Statut des positions"
            className={tabsListVariants({ variant: 'compact' })}
          >
            <button
              type="button"
              role="tab"
              aria-selected={positionStatus === 'active'}
              data-active={positionStatus === 'active' ? '' : undefined}
              className={cn(
                tabsTriggerVariants({
                  element: 'trigger',
                  variant: 'compact',
                }),
              )}
              onClick={() => setPositionStatus('active')}
            >
              {copy.activeTabLabel}
              <span className="rounded-full bg-background/40 px-1.5 py-0.5 text-[0.68rem] leading-none text-zinc-300">
                {activePositions.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={positionStatus === 'archived'}
              data-active={positionStatus === 'archived' ? '' : undefined}
              className={cn(
                tabsTriggerVariants({
                  element: 'trigger',
                  variant: 'compact',
                }),
              )}
              onClick={() => setPositionStatus('archived')}
            >
              Archivées
              <span className="rounded-full bg-background/40 px-1.5 py-0.5 text-[0.68rem] leading-none text-zinc-300">
                {archivedPositions.length}
              </span>
            </button>
          </div>
        </div>

        {positionStatus === 'active' ? (
          <div className="space-y-8">
            {singleBalance ? null : (
              <AccountPositionValuationChart
                accountKind={accountKind}
                currency={currency}
                positionIds={activePositions.map((position) => position.id)}
                timeline={accountValuationTimeline}
              />
            )}
            <div className="space-y-4">
              {singleBalance ? null : (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-lg font-semibold text-white">
                    {copy.activeSectionTitle}
                  </h3>
                  <PositionIndicatorsHelpDrawer />
                </div>
              )}
              <PositionList
                accountId={accountId}
                accountKind={accountKind}
                currency={currency}
                emptyDescription={
                  singleBalance
                    ? 'Ce type de compte se suit avec un solde unique. Le solde doit être créé automatiquement ou importé avant de saisir des mouvements et valorisations.'
                    : copy.emptyActiveDescription
                }
                emptyLabel={copy.emptyActiveLabel}
                emptyTitle={
                  singleBalance
                    ? 'Aucun solde configuré'
                    : copy.emptyActiveTitle
                }
                latestPositionValuations={latestPositionValuations}
                positionMetrics={positionMetrics}
                positions={activePositions}
                readOnly={readOnly}
                singleBalance={singleBalance}
                subjectCopy={subjectCopy}
                subjectColumnLabel={subjectCopy.positionColumnLabel}
                transactions={transactions}
                valuationSnapshots={valuationSnapshots}
                onPositionCreated={onPositionCreated}
                onPositionDeleted={onPositionDeleted}
                onPositionUpdated={onPositionUpdated}
                onTransactionCreated={onTransactionCreated}
              />
            </div>
          </div>
        ) : (
          <PositionList
            accountId={accountId}
            accountKind={accountKind}
            archived
            currency={currency}
            emptyDescription={copy.emptyArchivedDescription}
            emptyLabel="Archives"
            emptyTitle={copy.emptyArchivedTitle}
            latestPositionValuations={latestPositionValuations}
            positionMetrics={positionMetrics}
            positions={archivedPositions}
            readOnly={readOnly}
            singleBalance={singleBalance}
            subjectCopy={subjectCopy}
            subjectColumnLabel={subjectCopy.positionColumnLabel}
            transactions={transactions}
            valuationSnapshots={valuationSnapshots}
            onPositionUpdated={onPositionUpdated}
          />
        )}
      </div>
    </section>
  );
}

function PositionList({
  accountId,
  accountKind,
  archived = false,
  currency,
  emptyDescription,
  emptyLabel,
  emptyTitle,
  latestPositionValuations,
  onPositionCreated,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  positionMetrics,
  positions,
  readOnly,
  singleBalance,
  subjectCopy,
  subjectColumnLabel,
  transactions,
  valuationSnapshots,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  archived?: boolean;
  currency: string;
  emptyDescription: string;
  emptyLabel: string;
  emptyTitle: string;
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
  positionMetrics: ReadonlyMap<string, PortfolioPositionMetricsSummary>;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  singleBalance: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
  subjectColumnLabel: string;
  transactions: PortfolioTransactionSummary[];
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
}) {
  if (positions.length === 0) {
    return (
      <AccountTabEmptyState
        label={emptyLabel}
        title={emptyTitle}
        description={emptyDescription}
        action={
          readOnly || archived || singleBalance ? null : (
            <AddPortfolioPositionDialog
              accountId={accountId}
              accountKind={accountKind}
              onPositionCreated={onPositionCreated}
            />
          )
        }
      />
    );
  }

  const positionGroups = getVisiblePositionGroups(positions, singleBalance);
  const canCreatePosition = !readOnly && !archived && !singleBalance;

  return (
    <div className="space-y-4">
      {singleBalance ? null : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <p className="text-sm whitespace-nowrap text-muted-foreground">
            {formatPositionCount(positions.length, subjectCopy)}
          </p>
          {canCreatePosition ? (
            <AddPortfolioPositionDialog
              accountId={accountId}
              accountKind={accountKind}
              onPositionCreated={onPositionCreated}
            />
          ) : null}
        </div>
      )}
      {positionGroups.map((group) => (
        <section key={group.key} aria-label={group.title} className="space-y-0">
          <div className="sr-only">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-200">
                {group.title}
              </p>
              <p className="text-xs leading-5 text-muted-foreground">
                {group.description} ·{' '}
                {formatPositionCount(group.positions.length, subjectCopy)}
              </p>
            </div>
          </div>

          <PositionGroupEntries
            accountId={accountId}
            accountKind={accountKind}
            archived={archived}
            currency={currency}
            latestPositionValuations={latestPositionValuations}
            positionMetrics={positionMetrics}
            positions={group.positions}
            readOnly={readOnly}
            referencePositions={positions}
            singleBalance={singleBalance}
            subjectCopy={subjectCopy}
            subjectColumnLabel={subjectColumnLabel}
            transactions={transactions}
            valuationSnapshots={valuationSnapshots}
            onPositionDeleted={onPositionDeleted}
            onPositionUpdated={onPositionUpdated}
            onTransactionCreated={onTransactionCreated}
          />
        </section>
      ))}
    </div>
  );
}

function PositionGroupEntries({
  accountId,
  accountKind,
  archived,
  currency,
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
  subjectColumnLabel,
  transactions,
  valuationSnapshots,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  archived: boolean;
  currency: string;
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
  subjectColumnLabel: string;
  transactions: PortfolioTransactionSummary[];
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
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

  return (
    <>
      <div className="min-[70rem]:hidden">
        <Accordion multiple className="gap-3">
          {positions.map((position) => (
            <PositionMobileAccordionItem
              key={position.id}
              accountId={accountId}
              accountKind={accountKind}
              archived={archived}
              currency={currency}
              latestValuation={
                latestPositionValuations.get(position.id) ?? null
              }
              metrics={positionMetrics.get(position.id) ?? null}
              annualPerformanceRows={calculatePortfolioPositionAnnualPerformance(
                position.id,
                valuationSnapshots,
                transactions,
              )}
              transactions={transactions.filter(
                (transaction) =>
                  transaction.portfolioPositionId === position.id,
              )}
              valuationSnapshots={valuationSnapshots.filter(
                (snapshot) => snapshot.portfolioPositionId === position.id,
              )}
              position={position}
              positions={referencePositions}
              readOnly={readOnly}
              singleBalance={singleBalance}
              subjectCopy={subjectCopy}
              onPositionDeleted={onPositionDeleted}
              onPositionUpdated={onPositionUpdated}
              onTransactionCreated={onTransactionCreated}
            />
          ))}
        </Accordion>
      </div>

      <div className="hidden min-[70rem]:block">
        <Table className="table-fixed">
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead
                className={`w-[30%] ${ACCOUNT_TABLE_LEADING_HEAD_CLASS}`}
              >
                {subjectColumnLabel}
              </TableHead>
              <TableHead
                className={`w-[19%] ${ACCOUNT_TABLE_HEAD_CLASS} px-6 text-right`}
              >
                <div className="flex justify-end">
                  <PositionColumnHelp
                    label={singleBalance ? 'Solde valorisé' : 'Valorisation'}
                    description={
                      singleBalance
                        ? 'Dernier solde saisi manuellement pour ce compte.'
                        : `${getPositionValuedHelp(subjectCopy.singular)} Le poids indique sa part dans la valorisation totale du compte.`
                    }
                  />
                </div>
              </TableHead>
              <TableHead className={`w-[20%] ${ACCOUNT_TABLE_HEAD_CLASS} px-6`}>
                <PositionColumnHelp
                  label="Plus-value latente"
                  description={POSITION_UNREALIZED_GAIN_HELP}
                />
              </TableHead>
              <TableHead className={`w-[19%] ${ACCOUNT_TABLE_HEAD_CLASS} px-6`}>
                <PositionColumnHelp
                  label="Performance"
                  description="TWR et TRI calculés lorsque les flux et valorisations disponibles sont suffisants."
                />
              </TableHead>
              {readOnly ? null : (
                <TableHead
                  className={`w-[8rem] ${ACCOUNT_TABLE_HEAD_CLASS} text-right`}
                >
                  Actions
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {positions.map((position) => {
              const latestValuation =
                latestPositionValuations.get(position.id) ?? null;
              const metrics = positionMetrics.get(position.id) ?? null;
              const annualPerformanceRows =
                calculatePortfolioPositionAnnualPerformance(
                  position.id,
                  valuationSnapshots,
                  transactions,
                );
              const isDesktopExpanded = expandedDesktopPositionIds.includes(
                position.id,
              );
              const desktopColumnSpan = readOnly || singleBalance ? 4 : 5;
              const detailsRowId = `position-details-${position.id}`;

              return (
                <Fragment key={position.id}>
                  <TableRow className="border-border">
                    <TableCell className="px-6 py-4 whitespace-normal">
                      <div className="space-y-1">
                        <p className="font-medium text-white">
                          {position.label}
                        </p>
                        <PositionPrimaryMetadata position={position} />
                        <PositionArchiveHint
                          archived={archived}
                          position={position}
                          readOnly={readOnly}
                          subjectCopy={subjectCopy}
                        />
                        <Button
                          aria-controls={detailsRowId}
                          aria-expanded={isDesktopExpanded}
                          className={cn(
                            'mt-2 border border-app-accent/30 bg-app-accent-muted/35 px-3 py-1 text-xs font-semibold text-app-accent-soft hover:border-app-accent/50 hover:bg-app-accent-muted/65 hover:text-white',
                            isDesktopExpanded &&
                              'border-app-accent/55 bg-app-accent-muted/75 text-white',
                          )}
                          onClick={() =>
                            toggleDesktopPositionDetails(position.id)
                          }
                          size="sm"
                          type="button"
                          variant="surfaceGhost"
                        >
                          Détails
                          <ChevronDown
                            aria-hidden="true"
                            className={cn(
                              'h-3.5 w-3.5 transition-transform duration-200',
                              isDesktopExpanded && 'rotate-180',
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
                    <TableCell className="px-6 py-4">
                      <DesktopUnrealizedGainMetric
                        currency={currency}
                        metrics={metrics}
                      />
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <DesktopPerformanceSummary metrics={metrics} />
                    </TableCell>
                    {readOnly || singleBalance ? null : (
                      <TableCell
                        className={cn(
                          ACCOUNT_TABLE_COMPACT_ACTION_CELL_CLASS,
                          'px-6',
                        )}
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
                              <PositionAnnualPerformanceDialog
                                currency={currency}
                                positionLabel={position.label}
                                rows={annualPerformanceRows}
                                transactions={transactions.filter(
                                  (transaction) =>
                                    transaction.portfolioPositionId ===
                                    position.id,
                                )}
                                valuationSnapshots={valuationSnapshots.filter(
                                  (snapshot) =>
                                    snapshot.portfolioPositionId ===
                                    position.id,
                                )}
                              />
                              <PortfolioPositionRowActions
                                accountId={accountId}
                                accountKind={accountKind}
                                onPositionDeleted={onPositionDeleted}
                                onPositionUpdated={onPositionUpdated}
                                onTransactionCreated={onTransactionCreated}
                                position={position}
                                positions={referencePositions}
                              />
                            </div>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                  <DesktopPositionDetailsRow
                    colSpan={desktopColumnSpan}
                    currency={currency}
                    expanded={isDesktopExpanded}
                    id={detailsRowId}
                    metrics={metrics}
                    position={position}
                    singleBalance={singleBalance}
                  />
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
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

function DesktopPositionDetailsRow({
  colSpan,
  currency,
  expanded,
  id,
  metrics,
  position,
  singleBalance,
}: {
  colSpan: number;
  currency: string;
  expanded: boolean;
  id: string;
  metrics: PortfolioPositionMetricsSummary | null;
  position: PortfolioPositionHoldingSummary;
  singleBalance: boolean;
}) {
  return (
    <TableRow className="border-border bg-background/25 hover:bg-background/25">
      <TableCell colSpan={colSpan} className="px-0 py-0">
        <div
          id={id}
          aria-hidden={!expanded}
          className={cn(
            'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
            expanded
              ? 'grid-rows-[1fr] opacity-100'
              : 'grid-rows-[0fr] opacity-0',
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="px-6 py-5">
              <div className="grid gap-5 text-sm min-[76rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1.35fr)]">
                <DesktopDetailPanel title="Détention">
                  <DesktopHoldingMetric
                    currency={currency}
                    metrics={metrics}
                    position={position}
                  />
                </DesktopDetailPanel>
                <DesktopDetailPanel title="Indicateurs">
                  <dl className="grid gap-4 min-[90rem]:grid-cols-2">
                    <DesktopInternalRateOfReturnMetric metrics={metrics} />
                    <DesktopWeightMetric
                      metrics={metrics}
                      hidden={singleBalance}
                    />
                  </dl>
                </DesktopDetailPanel>
                <DesktopDetailPanel title="Informations">
                  <PositionIdentityMetadata
                    position={position}
                    currency={currency}
                  />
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
      <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-300">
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
            <span className="font-mono tabular-nums text-zinc-300">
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
      <p className="font-mono text-sm font-medium tabular-nums text-white">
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
        <dd className="font-mono text-sm font-medium tabular-nums text-white">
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
      <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-zinc-300">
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
      <span className="shrink-0 font-mono text-sm font-medium tabular-nums text-white">
        {value}
      </span>
    </span>
  );
}

function PositionUnrealizedGainLine({
  currency,
  label,
  value,
}: {
  currency: string;
  label: string;
  value: number | null;
}) {
  return (
    <span className="flex items-baseline justify-between gap-2">
      <span className="min-w-0 text-muted-foreground">{label}</span>
      <span
        className={cn(
          'shrink-0 font-mono text-sm font-medium tabular-nums',
          getSignedAmountClassName(value),
        )}
      >
        {value === null ? '—' : formatSignedCurrency(value, currency)}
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
        <dd className="font-mono text-sm font-medium tabular-nums text-white">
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
    description: 'Positions crypto avec réseau et plateforme.',
    key: 'crypto',
    title: 'Crypto-actifs',
  },
  {
    assetTypes: [
      PORTFOLIO_POSITION_ASSET_TYPES.cash,
      PORTFOLIO_POSITION_ASSET_TYPES.other,
    ],
    description: 'Liquidités manuelles et positions atypiques.',
    key: 'other',
    title: 'Autres et liquidités',
  },
];

function getVisiblePositionGroups(
  positions: PortfolioPositionHoldingSummary[],
  singleBalance: boolean,
) {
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

  return POSITION_GROUP_DEFINITIONS.map((group) => ({
    ...group,
    positions: positions.filter((position) =>
      group.assetTypes.includes(position.assetType),
    ),
  })).filter((group) => group.positions.length > 0);
}

function getPositionsSectionCopy(subject: string) {
  if (subject === 'solde') {
    return {
      activeSectionTitle: 'Solde du compte',
      activeTabLabel: 'Solde',
      emptyActiveDescription:
        'Ce type de compte se suit avec un solde unique. Le solde doit être créé automatiquement ou importé avant de saisir des mouvements et valorisations.',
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
        'Ajoutez un premier support pour commencer à suivre le contenu de ce plan.',
      emptyActiveLabel: 'Supports',
      emptyActiveTitle: 'Aucun support suivi pour le moment',
      emptyArchivedDescription:
        "Les supports archivés apparaîtront ici lorsqu'ils ne sont plus suivis mais que leur historique doit rester consultable.",
      emptyArchivedTitle: 'Aucun support archivé',
    };
  }

  return {
    activeSectionTitle: 'Positions suivies',
    activeTabLabel: 'Suivies',
    emptyActiveDescription:
      "Ajoutez une première position pour commencer à suivre le contenu de ce compte d'investissement.",
    emptyActiveLabel: 'Positions',
    emptyActiveTitle: 'Aucune position suivie pour le moment',
    emptyArchivedDescription:
      "Les positions archivées apparaîtront ici lorsqu'elles ne sont plus suivies mais que leur historique doit rester consultable.",
    emptyArchivedTitle: 'Aucune position archivée',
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
  annualPerformanceRows,
  archived,
  currency,
  latestValuation,
  metrics,
  position,
  positions,
  readOnly,
  singleBalance,
  subjectCopy,
  transactions,
  valuationSnapshots,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  annualPerformanceRows: ReturnType<
    typeof calculatePortfolioPositionAnnualPerformance
  >;
  archived: boolean;
  currency: string;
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
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
}) {
  return (
    <AccordionItem
      value={position.id}
      className="overflow-hidden rounded-xl border border-border bg-card px-4 py-4 not-last:border-b-border"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h3 className="text-base font-medium text-white">
              {position.label}
            </h3>
            <PositionTypeMetadata position={position} currency={currency} />
            <PositionArchiveHint
              archived={archived}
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
                  <PositionAnnualPerformanceDialog
                    currency={currency}
                    positionLabel={position.label}
                    rows={annualPerformanceRows}
                    transactions={transactions}
                    valuationSnapshots={valuationSnapshots}
                  />
                  <PortfolioPositionRowActions
                    accountId={accountId}
                    accountKind={accountKind}
                    onPositionDeleted={onPositionDeleted}
                    onPositionUpdated={onPositionUpdated}
                    onTransactionCreated={onTransactionCreated}
                    position={position}
                    positions={positions}
                    showManagementActions={false}
                    showTransactionShortcuts
                  />
                </div>
              )}
            </div>
          )}
        </div>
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
          {`Détails ${subjectCopy.singular === 'position' ? 'de la' : 'du'} ${subjectCopy.singular}`}
        </AccordionTrigger>
      </div>

      <AccordionContent className="pt-4">
        <dl className="space-y-3">
          <MobileDataRow
            label="Type"
            value={
              <span className="text-sm text-muted-foreground">
                {PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType]}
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
                  layout="inline"
                  onPositionDeleted={onPositionDeleted}
                  onPositionUpdated={onPositionUpdated}
                  onTransactionCreated={onTransactionCreated}
                  position={position}
                  positions={positions}
                  showManagementActions
                  showTransactionShortcuts={false}
                />
              }
            />
          )}
        </dl>
      </AccordionContent>
    </AccordionItem>
  );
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
  const followedLabel = singleBalance
    ? 'Mouvements nets'
    : POSITION_FOLLOWED_LABEL;
  const followedHelp = singleBalance
    ? 'Solde calculé depuis les versements, retraits et intérêts saisis.'
    : POSITION_FOLLOWED_HELP;
  const valuedLabel = singleBalance ? 'Solde valorisé' : 'Valorisé';
  const valuedHelp = singleBalance
    ? 'Dernier solde saisi manuellement pour ce compte.'
    : getPositionValuedHelp(subjectCopy.singular);

  return (
    <dl className="grid gap-3 text-sm">
      <MobileMetricBlock
        description={followedHelp}
        label={followedLabel}
        value={formatPositionFollowedValue(position, currency)}
      />
      <MobileMetricBlock
        description={valuedHelp}
        label={valuedLabel}
        value={
          latestValuation ? (
            <span className="space-y-1">
              <span className="block font-mono text-sm font-medium tabular-nums text-white">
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
      <MobileMetricBlock
        description={POSITION_UNREALIZED_GAIN_HELP}
        label="Plus-value latente"
        value={
          <span className="block space-y-0.5">
            <PositionUnrealizedGainLine
              currency={currency}
              label="Brut"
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
      <dd className="shrink-0 text-right font-medium text-white">{value}</dd>
    </div>
  );
}

function PositionArchiveHint({
  archived,
  position,
  readOnly,
  subjectCopy,
}: {
  archived: boolean;
  position: PortfolioPositionHoldingSummary;
  readOnly: boolean;
  subjectCopy: ReturnType<typeof getAccountDetailSubjectCopy>;
}) {
  if (archived || readOnly || !isSoldOrClearedPosition(position)) {
    return null;
  }

  return (
    <p className="text-xs text-app-warning-text">
      {formatArchiveHint(subjectCopy.singular)}
    </p>
  );
}

function formatArchiveHint(subject: string) {
  if (subject === 'position') {
    return 'Position soldée. Archivez-la si elle ne doit plus apparaître dans le suivi courant.';
  }

  return `${capitalize(subject)} soldé. Archivez-le s’il ne doit plus apparaître dans le suivi courant.`;
}

function getPositionValuedHelp(subject: string) {
  if (subject === 'support') {
    return 'Dernière valeur saisie manuellement pour ce support.';
  }

  return 'Dernière valeur saisie manuellement pour cette position.';
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function PositionIdentityMetadata({
  currency,
  position,
}: {
  currency: string;
  position: PortfolioPositionHoldingSummary;
}) {
  const metadataItems = [
    createPositionMetadataItem(
      'Type',
      PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType],
    ),
    createPositionMetadataItem('Symbole', position.symbol),
    createPositionMetadataItem('ISIN', position.isin),
    ...getPositionTypeMetadataItems(position, currency),
  ].filter(isPositionMetadataItem);

  return (
    <PositionMetadataInlineList
      className="flex flex-col"
      items={metadataItems}
    />
  );
}

function PositionPrimaryMetadata({
  position,
}: {
  position: PortfolioPositionHoldingSummary;
}) {
  const metadataItems = [
    createPositionMetadataItem('Symbole', position.symbol),
    createPositionMetadataItem('ISIN', position.isin),
  ].filter(isPositionMetadataItem);

  if (metadataItems.length === 0) {
    return null;
  }

  return (
    <PositionMetadataInlineList
      className="flex flex-wrap gap-x-3 gap-y-1"
      items={metadataItems}
    />
  );
}

function PositionTypeMetadata({
  currency,
  position,
}: {
  currency: string;
  position: PortfolioPositionHoldingSummary;
}) {
  const metadataItems = getPositionTypeMetadataItems(position, currency);

  if (metadataItems.length === 0) {
    return null;
  }

  return (
    <PositionMetadataInlineList
      className="flex flex-wrap gap-x-3 gap-y-1"
      items={metadataItems}
    />
  );
}

function PositionMetadataInlineList({
  className,
  items,
}: {
  className?: string;
  items: PositionMetadataItem[];
}) {
  return (
    <dl className={cn('space-y-1 text-xs text-muted-foreground', className)}>
      {items.map((item) => (
        <div key={item.label} className="inline-flex min-w-0 gap-1">
          <dt className="whitespace-nowrap">{item.label}</dt>
          <dd className="min-w-0 text-zinc-300">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PositionTypeMetadataRows({
  currency,
  position,
}: {
  currency: string;
  position: PortfolioPositionHoldingSummary;
}) {
  const metadataItems = getPositionTypeMetadataItems(position, currency);

  if (metadataItems.length === 0) {
    return null;
  }

  return metadataItems.map((item) => (
    <MobileDataRow
      key={item.label}
      label={item.label}
      value={
        <span className="text-sm text-muted-foreground">{item.value}</span>
      }
    />
  ));
}

type PositionMetadataItem = {
  label: string;
  value: string;
};

function getPositionTypeMetadataItems(
  position: PortfolioPositionHoldingSummary,
  currency: string,
) {
  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return getScpiPositionMetadataItems(position, currency);
  }

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return getBondPositionMetadataItems(position, currency);
  }

  return position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto
    ? getCryptoPositionMetadataItems(position)
    : getFundPositionMetadataItems(position);
}

function getScpiPositionMetadataItems(
  position: PortfolioPositionHoldingSummary,
  currency: string,
) {
  return [
    createPositionMetadataItem(
      'Souscription',
      position.scpiSharePrice
        ? formatCurrency(position.scpiSharePrice, currency)
        : null,
    ),
    createPositionMetadataItem(
      'Retrait',
      position.scpiWithdrawalPrice
        ? formatCurrency(position.scpiWithdrawalPrice, currency)
        : null,
    ),
  ].filter(isPositionMetadataItem);
}

function getBondPositionMetadataItems(
  position: PortfolioPositionHoldingSummary,
  currency: string,
) {
  return [
    createPositionMetadataItem('Émetteur', position.bondIssuer),
    createPositionMetadataItem(
      'Nominal',
      position.bondNominalValue
        ? formatCurrency(position.bondNominalValue, currency)
        : null,
    ),
    createPositionMetadataItem(
      'Coupon',
      position.bondCouponRate ? formatRate(position.bondCouponRate) : null,
    ),
    createPositionMetadataItem(
      'Échéance',
      position.bondMaturityDate ? formatDate(position.bondMaturityDate) : null,
    ),
  ].filter(isPositionMetadataItem);
}

function getCryptoPositionMetadataItems(
  position: PortfolioPositionHoldingSummary,
) {
  return [
    createPositionMetadataItem('Réseau', position.cryptoNetwork),
    createPositionMetadataItem('Plateforme', position.cryptoCustody),
  ].filter(isPositionMetadataItem);
}

function getFundPositionMetadataItems(
  position: PortfolioPositionHoldingSummary,
) {
  return [
    createPositionMetadataItem('Société de gestion', position.fundProvider),
    createPositionMetadataItem('Classe / support', position.fundShareClass),
  ].filter(isPositionMetadataItem);
}

function createPositionMetadataItem(
  label: string,
  value: string | null | undefined,
): PositionMetadataItem | null {
  return value ? { label, value } : null;
}

function isPositionMetadataItem(
  item: PositionMetadataItem | null,
): item is PositionMetadataItem {
  return item !== null;
}

function formatRate(value: string) {
  return `${Number(value).toLocaleString('fr-FR', {
    maximumFractionDigits: 4,
    minimumFractionDigits: 0,
  })} %`;
}

function formatPositionFollowedValue(
  position: PortfolioPositionHoldingSummary,
  currency: string,
) {
  if (position.holdingMetric === 'AMOUNT') {
    const formattedAmount = formatCurrency(position.holdingValue, currency);

    return isInvestedAmountPosition(position)
      ? `${formattedAmount} investis`
      : formattedAmount;
  }

  const formattedQuantity = formatQuantity(position.holdingValue);

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock) {
    return `${formattedQuantity} titres`;
  }

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf) {
    return `${formattedQuantity} parts`;
  }

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return `${formattedQuantity} parts`;
  }

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return `${formattedQuantity} obligations`;
  }

  if (position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return position.symbol
      ? `${formattedQuantity} ${position.symbol}`
      : formattedQuantity;
  }

  return formattedQuantity;
}

function formatPositionWeight(metrics: PortfolioPositionMetricsSummary | null) {
  return metrics?.weight === null || metrics?.weight === undefined
    ? '—'
    : POSITION_WEIGHT_FORMATTER.format(metrics.weight);
}

function formatPositionAverageCost(
  metrics: PortfolioPositionMetricsSummary | null,
  currency: string,
) {
  return metrics?.averageCost === null || metrics?.averageCost === undefined
    ? '—'
    : formatCurrency(metrics.averageCost.toFixed(4), currency);
}

function formatPositionReturn(value: number | null | undefined) {
  return value === null || value === undefined
    ? '—'
    : POSITION_RETURN_FORMATTER.format(value);
}

function getSignedAmountClassName(value: number | null) {
  if (value === null || value === 0) {
    return 'text-white';
  }

  return value > 0 ? 'text-emerald-300' : 'text-red-300';
}

function formatPositionInternalRateOfReturn(
  metrics: PortfolioPositionMetricsSummary | null | undefined,
) {
  if (!metrics || metrics.internalRateOfReturn === null) {
    return '—';
  }

  return POSITION_RETURN_FORMATTER.format(metrics.internalRateOfReturn);
}

function formatPositionOneYearInternalRateOfReturn(
  metrics: PortfolioPositionMetricsSummary | null | undefined,
) {
  if (!metrics || metrics.internalRateOfReturnOneYear === null) {
    return '—';
  }

  return POSITION_RETURN_FORMATTER.format(metrics.internalRateOfReturnOneYear);
}

function isInvestedAmountPosition(position: PortfolioPositionHoldingSummary) {
  return (
    position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.fund ||
    position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.opcvm ||
    position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.sicav ||
    position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.fcp ||
    position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.euroFund
  );
}

function isSoldOrClearedPosition(position: PortfolioPositionHoldingSummary) {
  return position.hasLinkedHistory && Number(position.holdingValue) === 0;
}
