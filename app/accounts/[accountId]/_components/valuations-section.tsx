/**
 * @fileoverview Valuation tab UI for the account detail route.
 */

import { type ReactNode, useMemo } from 'react';

import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import {
  AccountHistoryFiltersBar,
  AccountHistoryPaginationFooter,
  getAccountHistoryFilteredItems,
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
import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';
import { AccountTabEmptyState } from './account-detail-section-primitives';
import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { AddPortfolioValuationDialog } from './add-portfolio-valuation-dialog';
import { PortfolioImportDialog } from './portfolio-import-dialog';
import {
  getAccountCalculationEducationCopy,
  getAccountDetailSubjectCopy,
  getAccountDetailTabCopy,
} from './account-detail-copy';
import { ValuationHistoryGroups } from './valuation-history-groups';
import {
  formatSubjectCount,
  getValuationGroups,
  getValuationHistoryCopy,
  getValuationPositionFilterOptions,
  getValuationSnapshotSearchText,
} from './valuation-display-helpers';

type ValuationHistorySectionProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  canUsePortfolioImports?: boolean;
  currentPlan?: BillingPlan;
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
  positionLimitReached?: boolean;
  coveragePositions?: PortfolioPositionHoldingSummary[];
  positions: PortfolioPositionHoldingSummary[];
  serverHistory?: ValuationServerHistory | undefined;
  transactions?: PortfolioTransactionSummary[];
  hasAnyValuationSnapshots?: boolean | undefined;
  isAccountOnboarding?: boolean;
  valuationCoverageByDate?:
    | Record<string, PortfolioPositionHoldingSummary[]>
    | undefined;
  valuationPositionOptions?: readonly AccountHistoryFilterOption[] | undefined;
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
  valuationLimitReached?: boolean;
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
    activeTab: ACCOUNT_DETAIL_TAB_VALUES.valuations,
    filters: props.serverHistory?.filters ?? {
      endDate: '',
      optionValue: ALL_FILTER_VALUES,
      query: '',
      startDate: '',
    },
    keys: ACCOUNT_HISTORY_QUERY_KEYS.valuations,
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
  accountOpenedAt,
  canUsePortfolioImports = true,
  currentPlan = BILLING_PLANS.free,
  currency,
  readOnly = false,
  onValuationDeleted,
  onValuationUpdated,
  onValuationsCreated,
  onPositionCreated,
  positionLimitReached = false,
  positions,
  coveragePositions,
  hasAnyValuationSnapshots,
  isAccountOnboarding,
  transactions = EMPTY_TRANSACTIONS,
  serverHistory,
  serverControls,
  valuationCoverageByDate,
  valuationPositionOptions,
  valuationSnapshots,
  valuationLimitReached = false,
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
  const canCreateValuations = positions.length > 0;
  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const tabCopy = getAccountDetailTabCopy(accountKind);
  const copy = getValuationHistoryCopy(accountKind, canCreateValuations);
  const introDescription =
    getAccountCalculationEducationCopy(accountKind).valuationsTabDescription;
  const creationAction = getValuationCreationAction({
    accountId,
    accountKind,
    accountOpenedAt,
    canUsePortfolioImports,
    currentPlan,
    canCreateValuations,
    isAccountOnboarding: isAccountOnboarding === true,
    onPositionCreated,
    onValuationsCreated,
    positionLimitReached,
    positions,
    readOnly,
    singleBalance,
    valuationLimitReached,
    mobileLayout: showsValuationHistory ? 'inline' : 'fullWidth',
  });

  return (
    <section className="space-y-4">
      {showsValuationHistory ? (
        <ValuationHistoryContent
          accountId={accountId}
          accountKind={accountKind}
          accountOpenedAt={accountOpenedAt}
          activePositionIds={activePositionIds}
          creationAction={creationAction}
          currency={currency}
          displayHasActiveFilters={displayHasActiveFilters}
          displayState={displayState}
          historyHandlers={historyHandlers}
          introDescription={introDescription}
          onValuationDeleted={onValuationDeleted}
          onValuationUpdated={onValuationUpdated}
          onValuationsCreated={onValuationsCreated}
          readOnly={readOnly}
          subjectCopy={subjectCopy}
          tabCopy={tabCopy}
          valuationLimitReached={valuationLimitReached}
          visibleValuationPositionOptions={visibleValuationPositionOptions}
        />
      ) : (
        <AccountTabEmptyState
          label={tabCopy.valuations}
          title={getValuationEmptyTitle({
            fallbackTitle: copy.emptyTitle,
            singleBalance,
            tabCopy,
          })}
          description={getValuationEmptyDescription({
            canCreateValuations,
            fallbackDescription: copy.emptyDescription,
            introDescription,
          })}
          action={creationAction}
        />
      )}
    </section>
  );
}

function getValuationEmptyTitle({
  fallbackTitle,
  singleBalance,
  tabCopy,
}: {
  fallbackTitle: string;
  singleBalance: boolean;
  tabCopy: ReturnType<typeof getAccountDetailTabCopy>;
}) {
  return singleBalance ? tabCopy.valuationsEmptyTitle : fallbackTitle;
}

function getValuationEmptyDescription({
  canCreateValuations,
  fallbackDescription,
  introDescription,
}: {
  canCreateValuations: boolean;
  fallbackDescription: string;
  introDescription: string;
}) {
  return canCreateValuations ? introDescription : fallbackDescription;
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
    const serverControls = input.serverControls;
    const hasOptimisticFilters =
      getAccountHistoryPaginationResetKey(serverControls.filters) !==
      getAccountHistoryPaginationResetKey(input.serverHistory.filters);

    if (!hasOptimisticFilters) {
      return {
        currentPage: input.serverHistory.currentPage,
        filters: serverControls.filters,
        pageCount: input.serverHistory.pageCount,
        totalCount: input.serverHistory.totalCount,
        valuationGroups: input.valuationGroups,
      };
    }

    const valuationGroups = input.valuationGroups
      .map((group) => ({
        ...group,
        snapshots: getAccountHistoryFilteredItems({
          filters: serverControls.filters,
          getDate: (snapshot) => snapshot.valuedAt,
          getOptionValue: (snapshot) => snapshot.portfolioPositionId,
          getSearchText: getValuationSnapshotSearchText,
          items: group.snapshots,
        }),
      }))
      .filter((group) => group.snapshots.length > 0);

    return {
      currentPage: input.serverHistory.currentPage,
      filters: serverControls.filters,
      pageCount: input.serverHistory.pageCount,
      totalCount: valuationGroups.reduce(
        (count, group) => count + group.snapshots.length,
        0,
      ),
      valuationGroups,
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

type ValuationDisplayState = ReturnType<typeof getValuationDisplayState>;
type ValuationHistoryHandlers = ReturnType<typeof getValuationHistoryHandlers>;
type AccountDetailSubjectCopy = ReturnType<typeof getAccountDetailSubjectCopy>;

function ValuationHistoryContent({
  accountId,
  accountKind,
  accountOpenedAt,
  activePositionIds,
  creationAction,
  currency,
  displayHasActiveFilters,
  displayState,
  historyHandlers,
  introDescription,
  onValuationDeleted,
  onValuationUpdated,
  onValuationsCreated,
  readOnly,
  subjectCopy,
  tabCopy,
  visibleValuationPositionOptions,
  valuationLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  activePositionIds: Set<string>;
  creationAction: ReactNode;
  currency: string;
  displayHasActiveFilters: boolean;
  displayState: ValuationDisplayState;
  historyHandlers: ValuationHistoryHandlers;
  introDescription: string;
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
  readOnly: boolean;
  subjectCopy: AccountDetailSubjectCopy;
  tabCopy: ReturnType<typeof getAccountDetailTabCopy>;
  valuationLimitReached: boolean;
  visibleValuationPositionOptions: readonly AccountHistoryFilterOption[];
}) {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-col gap-4 min-[72rem]:flex-row min-[72rem]:items-start min-[72rem]:justify-between">
          <div className="max-w-3xl space-y-1 min-[72rem]:max-w-xl">
            <h3 className="text-lg font-semibold text-foreground">
              {tabCopy.valuationsHistoryTitle}
            </h3>
            <p className="text-sm leading-6 text-muted-foreground">
              {introDescription}
            </p>
          </div>
          {creationAction ? (
            <div className="sm:flex sm:justify-start min-[72rem]:justify-end">
              {creationAction}
            </div>
          ) : null}
        </div>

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
            <ValuationHistoryGroups
              accountId={accountId}
              accountKind={accountKind}
              accountOpenedAt={accountOpenedAt}
              activePositionIds={activePositionIds}
              currency={currency}
              displayHasActiveFilters={displayHasActiveFilters}
              groups={displayState.valuationGroups}
              onValuationDeleted={onValuationDeleted}
              onValuationUpdated={onValuationUpdated}
              onValuationsCreated={onValuationsCreated}
              readOnly={readOnly}
              valuationLimitReached={valuationLimitReached}
            />
            <AccountHistoryPaginationFooter
              currentPage={displayState.currentPage}
              itemLabelPlural={tabCopy.valuations.toLowerCase()}
              itemLabelSingular={tabCopy.valuation}
              pageCount={displayState.pageCount}
              totalCount={displayState.totalCount}
              onPageChange={historyHandlers.setCurrentPage}
            />
          </>
        ) : (
          <AccountTabEmptyState
            label={tabCopy.valuations}
            title={`${tabCopy.valuationsEmptyTitle.replace(
              ' pour le moment',
              '',
            )} ne correspond à votre recherche`}
            description={`Modifiez la recherche, la période ou le filtre ${subjectCopy.singular} pour retrouver des lignes.`}
            action={null}
          />
        )}
      </div>
    </div>
  );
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
  accountOpenedAt,
  canUsePortfolioImports,
  currentPlan,
  canCreateValuations,
  isAccountOnboarding,
  onPositionCreated,
  onValuationsCreated,
  positionLimitReached,
  positions,
  readOnly,
  singleBalance,
  valuationLimitReached,
  mobileLayout = 'inline',
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
  canCreateValuations: boolean;
  isAccountOnboarding: boolean;
  onPositionCreated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  positionLimitReached: boolean;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  singleBalance: boolean;
  valuationLimitReached: boolean;
  mobileLayout?: 'fullWidth' | 'inline';
}) {
  if (readOnly) {
    return null;
  }

  if (singleBalance) {
    if (!canCreateValuations) {
      return null;
    }

    const termDeposit = accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit;

    return (
      <AddPortfolioValuationDialog
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        currentPlan={currentPlan}
        isAccountOnboarding={isAccountOnboarding}
        label={termDeposit ? 'Valeur du compte' : 'Soldes relevés'}
        onValuationsCreated={onValuationsCreated}
        positions={positions}
        description={
          termDeposit
            ? 'Enregistrez la valeur du compte visible sur votre relevé ou espace bancaire. Ce montant alimente le tableau de bord et les analyses.'
            : 'Enregistrez le solde vu sur votre relevé bancaire à une date donnée. Les mouvements restent disponibles pour expliquer son évolution.'
        }
        title={
          termDeposit
            ? 'Ajouter une valeur du compte'
            : 'Ajouter un solde relevé'
        }
        triggerClassName="w-full sm:w-auto"
        triggerLabel={
          termDeposit
            ? 'Ajouter une valeur du compte'
            : 'Ajouter un solde relevé'
        }
        valuationLimitReached={valuationLimitReached}
      />
    );
  }

  if (!canCreateValuations) {
    return (
      <AddPortfolioPositionDialog
        accountId={accountId}
        accountKind={accountKind}
        currentPlan={currentPlan}
        onPositionCreated={onPositionCreated}
        positionLimitReached={positionLimitReached}
      />
    );
  }

  return (
    <div
      className={`gap-2 ${
        mobileLayout === 'fullWidth'
          ? 'flex w-full flex-col items-stretch sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end'
          : 'grid w-full grid-cols-2 items-stretch sm:flex sm:w-auto sm:flex-nowrap sm:items-center sm:justify-end'
      }`}
    >
      <PortfolioImportDialog
        accountId={accountId}
        canUsePortfolioImports={canUsePortfolioImports}
        currentPlan={currentPlan}
        triggerClassName="w-full sm:w-auto"
        triggerLabel="Importer des valorisations"
      />
      <AddPortfolioValuationDialog
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        currentPlan={currentPlan}
        isAccountOnboarding={isAccountOnboarding}
        onValuationsCreated={onValuationsCreated}
        positions={positions}
        triggerClassName="w-full sm:w-auto"
        valuationLimitReached={valuationLimitReached}
      />
    </div>
  );
}
