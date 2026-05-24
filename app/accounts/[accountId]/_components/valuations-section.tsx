/**
 * @fileoverview Valuation tab UI for the account detail route.
 */

import { useMemo, type ReactNode } from 'react';

import { StatusAlert } from '@/components/ui/status-alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { formatCurrency, formatDate } from './account-detail-formatters';
import {
  AccountHistoryFiltersBar,
  AccountHistoryPaginationFooter,
  getAccountHistoryPaginationResetKey,
  hasAccountHistoryActiveFilters,
  useAccountHistoryFilters,
  useAccountHistoryPagination,
  useAccountHistoryUrlControls,
  type AccountHistoryFilterOption,
} from './account-history-filters';
import {
  ACCOUNT_HISTORY_QUERY_KEYS,
  ALL_FILTER_VALUES,
  VALUATION_GROUPS_PAGE_SIZE,
  type AccountHistoryFilterState,
} from './account-history-query';
import { getAccountDetailTabHash } from './account-detail-tab-persistence';
import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';
import {
  ACCOUNT_TABLE_ACTION_CELL_CLASS,
  ACCOUNT_TABLE_HEAD_CLASS,
  ACCOUNT_TABLE_LEADING_HEAD_CLASS,
  ACCOUNT_TABLE_LEADING_MUTED_CELL_CLASS,
  AccountHistoryGroupCard,
  AccountHistoryGroupHeader,
  AccountTabEmptyState,
} from './account-detail-section-primitives';
import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { AddPortfolioValuationDialog } from './add-portfolio-valuation-dialog';
import { PortfolioImportDialog } from './portfolio-import-dialog';
import { getAccountDetailSubjectCopy } from './account-detail-copy';
import { PortfolioValuationRowActions } from './portfolio-valuation-row-actions';
import {
  formatMissingPositionLabels,
  formatSubjectCount,
  getCompactValuationGroupDescription,
  getValuationGroupDescription,
  getValuationGroups,
  getValuationGroupTotal,
  getValuationHistoryCopy,
  getValuationPositionFilterOptions,
  getValuationSnapshotMetadata,
  getValuationSnapshotSearchText,
  isLinkedToArchivedPosition,
  shouldShowValuationCoverageNotice,
} from './valuation-display-helpers';

type ValuationHistorySectionProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  currency: string;
  readOnly?: boolean;
  onValuationDeleted?: ((snapshotId: string) => void) | undefined;
  onValuationUpdated?:
    | ((
        snapshot: PortfolioValuationSnapshotSummary,
        deletedSnapshotIds: string[],
      ) => void)
    | undefined;
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  onPositionCreated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  coveragePositions?: PortfolioPositionHoldingSummary[];
  positions: PortfolioPositionHoldingSummary[];
  serverHistory?: ValuationServerHistory | undefined;
  transactions?: PortfolioTransactionSummary[];
  hasAnyValuationSnapshots?: boolean | undefined;
  valuationCoverageByDate?:
    | Record<string, PortfolioPositionHoldingSummary[]>
    | undefined;
  valuationPositionOptions?: readonly AccountHistoryFilterOption[] | undefined;
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
};

const EMPTY_TRANSACTIONS: PortfolioTransactionSummary[] = [];

type ValuationServerHistory = {
  currentPage: number;
  filters: AccountHistoryFilterState;
  pageCount: number;
  totalCount: number;
};

type ValuationUrlControls = ReturnType<typeof useAccountHistoryUrlControls>;

/**
 * Renders grouped valuation snapshots for desktop and mobile layouts.
 *
 * @param props Valuation tab props.
 * @returns Valuation tab content.
 */
export function ValuationHistorySection(props: ValuationHistorySectionProps) {
  if (props.serverHistory) {
    return <ValuationHistorySectionServer {...props} />;
  }

  return <ValuationHistorySectionView {...props} />;
}

function ValuationHistorySectionServer(props: ValuationHistorySectionProps) {
  const serverControls = useAccountHistoryUrlControls({
    filters: props.serverHistory?.filters ?? {
      endDate: '',
      optionValue: ALL_FILTER_VALUES,
      query: '',
      startDate: '',
    },
    keys: ACCOUNT_HISTORY_QUERY_KEYS.valuations,
    tabHash: getAccountDetailTabHash(ACCOUNT_DETAIL_TAB_VALUES.valuations),
  });

  return (
    <ValuationHistorySectionView {...props} serverControls={serverControls} />
  );
}

/**
 * Renders grouped valuation snapshots for desktop and mobile layouts.
 *
 * @param accountId Account identifier used by valuation actions.
 * @param currency Account currency code.
 * @param positions Positions available for valuation creation.
 * @param readOnly Whether mutation controls should be hidden.
 * @param valuationSnapshots Valuation snapshots to display.
 * @returns Valuation tab content.
 */
function ValuationHistorySectionView({
  accountId,
  accountKind,
  currency,
  readOnly = false,
  onValuationDeleted,
  onValuationUpdated,
  onValuationsCreated,
  onPositionCreated,
  positions,
  coveragePositions,
  hasAnyValuationSnapshots,
  transactions = EMPTY_TRANSACTIONS,
  serverHistory,
  serverControls,
  valuationCoverageByDate,
  valuationPositionOptions,
  valuationSnapshots,
}: ValuationHistorySectionProps & {
  serverControls?: ValuationUrlControls | undefined;
}) {
  const valuationCoveragePositions = coveragePositions ?? positions;
  const {
    filteredItems: filteredValuationSnapshots,
    filters,
    resetFilters,
    setFilters,
  } = useAccountHistoryFilters({
    getDate: (snapshot) => snapshot.valuedAt,
    getOptionValue: (snapshot) => snapshot.portfolioPositionId,
    getSearchText: getValuationSnapshotSearchText,
    items: valuationSnapshots,
  });
  const valuationGroups = useMemo(
    () =>
      getValuationGroups({
        positions: valuationCoveragePositions,
        snapshots: filteredValuationSnapshots,
        accountKind,
        transactions,
        valuationCoverageByDate,
      }),
    [
      accountKind,
      filteredValuationSnapshots,
      transactions,
      valuationCoverageByDate,
      valuationCoveragePositions,
    ],
  );
  const {
    currentPage,
    pageCount,
    paginatedItems: paginatedValuationGroups,
    setCurrentPage,
  } = useAccountHistoryPagination({
    items: valuationGroups,
    pageSize: VALUATION_GROUPS_PAGE_SIZE,
    resetKey: getAccountHistoryPaginationResetKey(filters),
  });
  const displayState = getValuationDisplayState({
    currentPage,
    filteredCount: filteredValuationSnapshots.length,
    filters,
    pageCount,
    paginatedValuationGroups,
    serverControls,
    serverHistory,
    valuationGroups,
  });
  const displayHasActiveFilters = hasAccountHistoryActiveFilters(
    displayState.filters,
  );
  const historyHandlers = getValuationHistoryHandlers({
    resetFilters,
    serverControls,
    serverHistory,
    setCurrentPage,
    setFilters,
  });
  const visibleValuationPositionOptions =
    valuationPositionOptions ??
    getValuationPositionFilterOptions(valuationSnapshots);
  const showsValuationHistory =
    hasAnyValuationSnapshots ?? valuationSnapshots.length > 0;
  const activePositionIds = new Set(positions.map((position) => position.id));
  const showsActionsColumn = !readOnly;
  const canCreateValuations = positions.length > 0;
  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const copy = getValuationHistoryCopy(accountKind, canCreateValuations);
  const creationAction = getValuationCreationAction({
    accountId,
    accountKind,
    canCreateValuations,
    onPositionCreated,
    onValuationsCreated,
    positions,
    readOnly,
    singleBalance,
  });

  return (
    <section className="space-y-4">
      {showsValuationHistory ? (
        <div className="space-y-8">
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white">
              Historique des valorisations
            </h3>

            {creationAction ? (
              <div className="flex justify-end">{creationAction}</div>
            ) : null}

            <AccountHistoryFiltersBar
              filters={displayState.filters}
              optionLabel={subjectCopy.positionColumnLabel}
              optionPlaceholder={`Tous les ${formatSubjectCount(subjectCopy.singular, 2)}`}
              options={visibleValuationPositionOptions}
              searchLabel="Recherche"
              searchPlaceholder={`${subjectCopy.positionColumnLabel}, symbole, type...`}
              onFiltersChange={historyHandlers.setFilters}
              onReset={historyHandlers.resetFilters}
            />

            {displayState.totalCount > 0 ? (
              <>
                <div className="hidden space-y-4 min-[56.25rem]:block">
                  {displayState.valuationGroups.map((group) => (
                    <AccountHistoryGroupCard key={group.dateKey}>
                      <AccountHistoryGroupHeader
                        label={`Valorisation du ${formatDate(group.snapshots[0]!.valuedAt)}`}
                        description={getValuationGroupDescription(
                          group.snapshots.length,
                          accountKind,
                        )}
                        total={formatCurrency(
                          getValuationGroupTotal(group.snapshots),
                          currency,
                        )}
                      >
                        {shouldShowValuationCoverageNotice(
                          group,
                          readOnly,
                          displayHasActiveFilters,
                        ) ? (
                          <ValuationCoverageNotice
                            accountId={accountId}
                            accountKind={accountKind}
                            dateKey={group.dateKey}
                            missingPositions={group.missingPositions}
                            onValuationsCreated={onValuationsCreated}
                          />
                        ) : null}
                      </AccountHistoryGroupHeader>

                      <Table
                        className="table-fixed"
                        containerClassName="rounded-none border-0 bg-transparent"
                      >
                        <TableHeader>
                          <TableRow className="border-border hover:bg-transparent">
                            <TableHead
                              className={`w-[14%] ${ACCOUNT_TABLE_LEADING_HEAD_CLASS}`}
                            >
                              Date
                            </TableHead>
                            <TableHead
                              className={`w-[34%] ${ACCOUNT_TABLE_HEAD_CLASS}`}
                            >
                              {subjectCopy.positionColumnLabel}
                            </TableHead>
                            <TableHead
                              className={`w-[28%] ${ACCOUNT_TABLE_HEAD_CLASS}`}
                            >
                              Détail
                            </TableHead>
                            <TableHead
                              className={`w-[14%] ${ACCOUNT_TABLE_HEAD_CLASS} text-right`}
                            >
                              Valeur totale
                            </TableHead>
                            {showsActionsColumn ? (
                              <TableHead
                                className={`w-[10%] ${ACCOUNT_TABLE_LEADING_HEAD_CLASS} text-right`}
                              >
                                Actions
                              </TableHead>
                            ) : null}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {group.snapshots.map((snapshot) => (
                            <TableRow
                              key={snapshot.id}
                              className="border-border"
                            >
                              <TableCell
                                className={
                                  ACCOUNT_TABLE_LEADING_MUTED_CELL_CLASS
                                }
                              >
                                {formatDate(snapshot.valuedAt)}
                              </TableCell>
                              <TableCell className="px-4 py-4 whitespace-normal">
                                <p className="font-medium leading-5 text-white">
                                  {snapshot.positionLabel}
                                </p>
                                {isLinkedToArchivedPosition(
                                  snapshot,
                                  activePositionIds,
                                ) ? (
                                  <ArchivedPositionStatus
                                    label={subjectCopy.archivedLabel}
                                  />
                                ) : null}
                              </TableCell>
                              <TableCell className="px-4 py-4 text-sm leading-5 text-muted-foreground">
                                {getValuationSnapshotMetadata(
                                  accountKind,
                                  snapshot,
                                ) || '-'}
                              </TableCell>
                              <TableCell className="px-4 py-4 text-right font-mono text-sm font-medium tabular-nums text-white">
                                {formatCurrency(snapshot.value, currency)}
                              </TableCell>
                              {showsActionsColumn ? (
                                <TableCell
                                  className={ACCOUNT_TABLE_ACTION_CELL_CLASS}
                                >
                                  {isLinkedToArchivedPosition(
                                    snapshot,
                                    activePositionIds,
                                  ) ? null : (
                                    <div className="flex justify-end">
                                      <PortfolioValuationRowActions
                                        accountId={accountId}
                                        accountKind={accountKind}
                                        onValuationDeleted={onValuationDeleted}
                                        onValuationUpdated={onValuationUpdated}
                                        snapshot={snapshot}
                                      />
                                    </div>
                                  )}
                                </TableCell>
                              ) : null}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </AccountHistoryGroupCard>
                  ))}
                </div>

                <div className="space-y-2 min-[56.25rem]:hidden">
                  {displayState.valuationGroups.map((group) => (
                    <AccountHistoryGroupCard
                      key={group.dateKey}
                      className="rounded-xl"
                    >
                      <AccountHistoryGroupHeader
                        compact
                        label={`Valorisation du ${formatDate(group.snapshots[0]!.valuedAt)}`}
                        description={getCompactValuationGroupDescription(
                          group.snapshots.length,
                          accountKind,
                        )}
                        total={formatCurrency(
                          getValuationGroupTotal(group.snapshots),
                          currency,
                        )}
                      >
                        {shouldShowValuationCoverageNotice(
                          group,
                          readOnly,
                          displayHasActiveFilters,
                        ) ? (
                          <ValuationCoverageNotice
                            accountId={accountId}
                            accountKind={accountKind}
                            dateKey={group.dateKey}
                            missingPositions={group.missingPositions}
                            onValuationsCreated={onValuationsCreated}
                          />
                        ) : null}
                      </AccountHistoryGroupHeader>

                      <div className="space-y-2">
                        {group.snapshots.map((snapshot) => (
                          <article
                            key={snapshot.id}
                            className="space-y-4 bg-app-surface-raised px-4 py-4"
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div className="min-w-0 space-y-1">
                                <p className="text-sm font-medium text-white">
                                  {snapshot.positionLabel}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {formatDate(snapshot.valuedAt)}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {getValuationSnapshotMetadata(
                                    accountKind,
                                    snapshot,
                                  )}
                                </p>
                                {isLinkedToArchivedPosition(
                                  snapshot,
                                  activePositionIds,
                                ) ? (
                                  <ArchivedPositionStatus
                                    label={subjectCopy.archivedLabel}
                                  />
                                ) : null}
                              </div>
                              <div className="flex shrink-0 flex-col items-end gap-2">
                                <p className="text-right font-mono text-sm font-medium tabular-nums text-white">
                                  {formatCurrency(snapshot.value, currency)}
                                </p>
                              </div>
                            </div>

                            {!readOnly &&
                            !isLinkedToArchivedPosition(
                              snapshot,
                              activePositionIds,
                            ) ? (
                              <dl className="grid gap-3 border-t border-border/60 pt-3 text-sm">
                                <ValuationMobileMetricRow
                                  label="Actions"
                                  value={
                                    <PortfolioValuationRowActions
                                      accountId={accountId}
                                      accountKind={accountKind}
                                      layout="inline"
                                      onValuationDeleted={onValuationDeleted}
                                      onValuationUpdated={onValuationUpdated}
                                      snapshot={snapshot}
                                    />
                                  }
                                />
                              </dl>
                            ) : null}
                          </article>
                        ))}
                      </div>
                    </AccountHistoryGroupCard>
                  ))}
                </div>
                <AccountHistoryPaginationFooter
                  currentPage={displayState.currentPage}
                  itemLabelPlural="valorisations"
                  itemLabelSingular="valorisation"
                  pageCount={displayState.pageCount}
                  totalCount={displayState.totalCount}
                  onPageChange={historyHandlers.setCurrentPage}
                />
              </>
            ) : (
              <AccountTabEmptyState
                label="Valorisations"
                title="Aucune valorisation ne correspond à votre recherche"
                description={`Modifiez la recherche, la période ou le filtre ${subjectCopy.singular} pour retrouver des lignes.`}
                action={null}
              />
            )}
          </div>
        </div>
      ) : (
        <AccountTabEmptyState
          label="Valorisations"
          title={copy.emptyTitle}
          description={copy.emptyDescription}
          action={creationAction}
        />
      )}
    </section>
  );
}

function getValuationDisplayState(input: {
  currentPage: number;
  filteredCount: number;
  filters: AccountHistoryFilterState;
  pageCount: number;
  paginatedValuationGroups: ReturnType<typeof getValuationGroups>;
  serverControls?: ValuationUrlControls | undefined;
  serverHistory?: ValuationServerHistory | undefined;
  valuationGroups: ReturnType<typeof getValuationGroups>;
}) {
  if (input.serverHistory && input.serverControls) {
    return {
      currentPage: input.serverHistory.currentPage,
      filters: input.serverControls.filters,
      pageCount: input.serverHistory.pageCount,
      totalCount: input.serverHistory.totalCount,
      valuationGroups: input.valuationGroups,
    };
  }

  return {
    currentPage: input.currentPage,
    filters: input.filters,
    pageCount: input.pageCount,
    totalCount: input.filteredCount,
    valuationGroups: input.paginatedValuationGroups,
  };
}

function getValuationHistoryHandlers(input: {
  resetFilters: () => void;
  serverControls?: ValuationUrlControls | undefined;
  serverHistory?: ValuationServerHistory | undefined;
  setCurrentPage: (page: number) => void;
  setFilters: (filters: AccountHistoryFilterState) => void;
}) {
  if (input.serverHistory && input.serverControls) {
    return {
      resetFilters: input.serverControls.resetFilters,
      setCurrentPage: input.serverControls.setCurrentPage,
      setFilters: input.serverControls.setFilters,
    };
  }

  return {
    resetFilters: input.resetFilters,
    setCurrentPage: input.setCurrentPage,
    setFilters: input.setFilters,
  };
}

function getValuationCreationAction({
  accountId,
  accountKind,
  canCreateValuations,
  onPositionCreated,
  onValuationsCreated,
  positions,
  readOnly,
  singleBalance,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  canCreateValuations: boolean;
  onPositionCreated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  singleBalance: boolean;
}) {
  if (readOnly || singleBalance) {
    return null;
  }

  if (!canCreateValuations) {
    return (
      <AddPortfolioPositionDialog
        accountId={accountId}
        accountKind={accountKind}
        onPositionCreated={onPositionCreated}
      />
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <PortfolioImportDialog
        accountId={accountId}
        triggerLabel="Importer des valorisations"
      />
      <AddPortfolioValuationDialog
        accountId={accountId}
        accountKind={accountKind}
        onValuationsCreated={onValuationsCreated}
        positions={positions}
      />
    </div>
  );
}

function ValuationMobileMetricRow({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-3 first:border-t-0 first:pt-0">
      <dt className="min-w-0 text-muted-foreground">{label}</dt>
      <dd className="shrink-0 text-right font-medium text-white">{value}</dd>
    </div>
  );
}

function ArchivedPositionStatus({ label }: { label: string }) {
  return (
    <p className="text-xs font-medium uppercase tracking-[0.12em] text-app-warning-text">
      {label}
    </p>
  );
}

function ValuationCoverageNotice({
  accountId,
  accountKind,
  dateKey,
  missingPositions,
  onValuationsCreated,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  dateKey: string;
  missingPositions: PortfolioPositionHoldingSummary[];
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
}) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const missingSubject = formatSubjectCount(
    subjectCopy.singular,
    missingPositions.length,
  );

  return (
    <StatusAlert
      className="rounded-xl px-3 py-3"
      variant="warning"
      title="Valorisation incomplète"
      description={`${missingPositions.length} ${missingSubject} sans valorisation sur cette date : ${formatMissingPositionLabels(missingPositions)}.`}
      action={
        <AddPortfolioValuationDialog
          accountId={accountId}
          accountKind={accountKind}
          description={`Renseignez les ${formatSubjectCount(subjectCopy.singular, 2)} manquants pour compléter cette date de valorisation. Les valeurs déjà enregistrées sur cette date ne sont pas modifiées.`}
          initialValuedAt={dateKey}
          onValuationsCreated={onValuationsCreated}
          positions={missingPositions}
          title="Compléter la valorisation"
          triggerLabel="Compléter cette date"
          triggerVariant="warning"
        />
      }
    />
  );
}
