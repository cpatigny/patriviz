/**
 * @fileoverview Transaction tab UI for the account detail route.
 */

import type { ReactNode } from 'react';

import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { PORTFOLIO_IMPORT_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
  PortfolioCorporateActionSummary,
} from '@/lib/types/portfolio';

import {
  AccountHistoryFiltersBar,
  AccountHistoryPaginationFooter,
  getAccountHistoryFilteredItems,
  getAccountHistoryPaginationResetKey,
  resolveAccountHistoryHandlers,
  useAccountHistoryFilters,
  useAccountHistoryPagination,
  useAccountHistoryUrlControls,
  type AccountHistoryFilterOption,
} from './account-history-filters';
import {
  ACCOUNT_HISTORY_QUERY_KEYS,
  ACCOUNT_TRANSACTIONS_PAGE_SIZE,
  ALL_FILTER_VALUES,
  type AccountHistoryFilterState,
} from './account-history-query';
import { ACCOUNT_DETAIL_TAB_VALUES } from './account-detail-tab-values';
import { AccountTabEmptyState } from './account-detail-section-primitives';
import {
  getAccountCalculationEducationCopy,
  getAccountDetailTabCopy,
} from './account-detail-copy';
import { AddPortfolioArbitrageDialog } from './add-portfolio-arbitrage-dialog';
import { AddPortfolioTransactionDialog } from './add-portfolio-transaction-dialog';
import { AddPortfolioCorporateActionDialog } from './add-portfolio-corporate-action-dialog';
import { PortfolioImportDialog } from './portfolio-import-dialog';
import { TransactionHistoryGroups } from './transaction-history-groups';
import { PortfolioCorporateActionHistory } from './portfolio-corporate-action-history';
import {
  getTransactionKindLabel,
  groupTransactionsByMonth,
} from './transaction-display-helpers';

type TransactionsSectionProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  canUsePortfolioImports?: boolean;
  currentPlan?: BillingPlan;
  corporateActions?: PortfolioCorporateActionSummary[];
  readOnly?: boolean;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  onTransactionDeleted?: ((transactionId: string) => void) | undefined;
  onTransactionUpdated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  serverHistory?: TransactionsServerHistory | undefined;
  hasAnyTransactions?: boolean | undefined;
  transactionKindOptions?: readonly AccountHistoryFilterOption[] | undefined;
  transactionLimitReached?: boolean;
  transactions: PortfolioTransactionSummary[];
};

type TransactionsServerHistory = {
  currentPage: number;
  filters: AccountHistoryFilterState;
  pageCount: number;
  totalCount: number;
};

type TransactionsUrlControls = ReturnType<typeof useAccountHistoryUrlControls>;

/**
 * Renders grouped account transactions for desktop and mobile layouts.
 *
 * @param props Transaction tab props.
 * @returns Transaction tab content.
 */
export function TransactionsSection(props: TransactionsSectionProps) {
  if (props.serverHistory) {
    return <TransactionsSectionServer {...props} />;
  }

  return <TransactionsSectionView {...props} />;
}

function TransactionsSectionServer(props: TransactionsSectionProps) {
  const serverControls = useAccountHistoryUrlControls({
    activeTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
    filters: props.serverHistory?.filters ?? {
      endDate: '',
      optionValue: ALL_FILTER_VALUES,
      query: '',
      startDate: '',
    },
    keys: ACCOUNT_HISTORY_QUERY_KEYS.transactions,
  });

  return <TransactionsSectionView {...props} serverControls={serverControls} />;
}

/**
 * Renders grouped account transactions for desktop and mobile layouts.
 *
 * @param accountId Account identifier used by row actions.
 * @param accountKind Account kind used by transaction forms.
 * @param positions Positions available for transaction actions.
 * @param readOnly Whether mutation controls should be hidden.
 * @param transactions Account transaction summaries.
 * @returns Transaction tab content.
 */
function TransactionsSectionView({
  accountId,
  accountKind,
  accountOpenedAt,
  canUsePortfolioImports = true,
  currentPlan = BILLING_PLANS.free,
  corporateActions = [],
  readOnly = false,
  onTransactionCreated,
  onTransactionDeleted,
  onTransactionUpdated,
  positions,
  serverHistory,
  serverControls,
  hasAnyTransactions,
  transactionKindOptions,
  transactionLimitReached = false,
  transactions,
}: TransactionsSectionProps & {
  serverControls?: TransactionsUrlControls | undefined;
}) {
  const {
    filteredItems: filteredTransactions,
    filters,
    resetFilters,
    setFilters,
  } = useAccountHistoryFilters({
    getDate: (transaction) => transaction.executedAt,
    getOptionValue: (transaction) => transaction.kind,
    getSearchText: (transaction) =>
      getTransactionSearchText(accountKind, transaction),
    items: transactions,
  });
  const {
    currentPage,
    pageCount,
    paginatedItems: paginatedTransactions,
    setCurrentPage,
  } = useAccountHistoryPagination({
    items: filteredTransactions,
    pageSize: ACCOUNT_TRANSACTIONS_PAGE_SIZE,
    resetKey: getAccountHistoryPaginationResetKey(filters),
  });
  const displayState = getTransactionsDisplayState({
    accountKind,
    currentPage,
    filteredCount: filteredTransactions.length,
    filters,
    pageCount,
    paginatedTransactions,
    serverControls,
    serverHistory,
    transactions,
  });
  const historyHandlers = resolveAccountHistoryHandlers({
    local: { resetFilters, setCurrentPage, setFilters },
    serverControls,
    serverHistory,
  });
  const transactionsByMonth = groupTransactionsByMonth(
    displayState.transactions,
  );
  const historyCreationActions = readOnly ? null : (
    <TransactionCreationActions
      accountId={accountId}
      accountKind={accountKind}
      accountOpenedAt={accountOpenedAt}
      align="responsiveEnd"
      canUsePortfolioImports={canUsePortfolioImports}
      currentPlan={currentPlan}
      onTransactionCreated={onTransactionCreated}
      positions={positions}
      transactionLimitReached={transactionLimitReached}
    />
  );
  const emptyStateCreationActions = readOnly ? null : (
    <TransactionCreationActions
      accountId={accountId}
      accountKind={accountKind}
      accountOpenedAt={accountOpenedAt}
      align="center"
      canUsePortfolioImports={canUsePortfolioImports}
      currentPlan={currentPlan}
      mobileLayout="fullWidth"
      onTransactionCreated={onTransactionCreated}
      positions={positions}
      transactionLimitReached={transactionLimitReached}
    />
  );
  const visibleTransactionKindOptions =
    transactionKindOptions ??
    getTransactionKindFilterOptions(accountKind, transactions);
  const showsHistory =
    (hasAnyTransactions ?? transactions.length > 0) ||
    corporateActions.length > 0;
  const introDescription =
    getAccountCalculationEducationCopy(accountKind).operationsTabDescription;
  const tabCopy = getAccountDetailTabCopy(accountKind);

  return (
    <section className="space-y-4">
      {showsHistory ? (
        <TransactionHistoryContent
          accountId={accountId}
          accountKind={accountKind}
          accountOpenedAt={accountOpenedAt}
          corporateActions={corporateActions}
          creationActions={historyCreationActions}
          displayState={displayState}
          historyHandlers={historyHandlers}
          introDescription={introDescription}
          onTransactionDeleted={onTransactionDeleted}
          onTransactionUpdated={onTransactionUpdated}
          positions={positions}
          readOnly={readOnly}
          tabCopy={tabCopy}
          transactionsByMonth={transactionsByMonth}
          transactionKindOptions={visibleTransactionKindOptions}
        />
      ) : (
        <AccountTabEmptyState
          label={tabCopy.operations}
          title={tabCopy.operationsEmptyTitle}
          description={introDescription}
          action={emptyStateCreationActions}
        />
      )}
    </section>
  );
}

type TransactionsDisplayState = ReturnType<typeof getTransactionsDisplayState>;
type TransactionsHistoryHandlers = ReturnType<
  typeof resolveAccountHistoryHandlers
>;

function TransactionHistoryContent({
  accountId,
  accountKind,
  accountOpenedAt,
  corporateActions,
  creationActions,
  displayState,
  historyHandlers,
  introDescription,
  onTransactionDeleted,
  onTransactionUpdated,
  positions,
  readOnly,
  tabCopy,
  transactionsByMonth,
  transactionKindOptions,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  corporateActions: PortfolioCorporateActionSummary[];
  creationActions: ReactNode;
  displayState: TransactionsDisplayState;
  historyHandlers: TransactionsHistoryHandlers;
  introDescription: string;
  onTransactionDeleted?: ((transactionId: string) => void) | undefined;
  onTransactionUpdated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  tabCopy: ReturnType<typeof getAccountDetailTabCopy>;
  transactionsByMonth: ReturnType<typeof groupTransactionsByMonth>;
  transactionKindOptions: readonly AccountHistoryFilterOption[];
}) {
  const activePositionIds = new Set(positions.map((position) => position.id));

  return (
    <>
      <div className="flex flex-col gap-4 min-[72rem]:flex-row min-[72rem]:items-start min-[72rem]:justify-between">
        <div className="max-w-3xl space-y-1 min-[72rem]:max-w-xl">
          <h3 className="text-lg font-semibold text-foreground">
            {tabCopy.operations}
          </h3>
          <p className="text-sm leading-6 text-muted-foreground">
            {introDescription}
          </p>
        </div>
        {creationActions}
      </div>

      <AccountHistoryFiltersBar
        filters={displayState.filters}
        optionLabel={tabCopy.operation}
        optionPlaceholder={tabCopy.operationsFilterPlaceholder}
        options={transactionKindOptions}
        searchLabel="Recherche"
        searchPlaceholder="Support, symbole, note..."
        onFiltersChange={historyHandlers.setFilters}
        onReset={historyHandlers.resetFilters}
      />

      {displayState.totalCount > 0 || corporateActions.length > 0 ? (
        <>
          <PortfolioCorporateActionHistory
            accountId={accountId}
            actions={corporateActions}
            positions={positions}
            readOnly={readOnly}
          />
          {displayState.totalCount > 0 ? (
            <TransactionHistoryGroups
              accountId={accountId}
              accountKind={accountKind}
              accountOpenedAt={accountOpenedAt}
              activePositionIds={activePositionIds}
              groups={transactionsByMonth}
              onTransactionDeleted={onTransactionDeleted}
              onTransactionUpdated={onTransactionUpdated}
              positions={positions}
              readOnly={readOnly}
            />
          ) : null}
          <AccountHistoryPaginationFooter
            currentPage={displayState.currentPage}
            itemLabelPlural={tabCopy.operations.toLowerCase()}
            itemLabelSingular={tabCopy.operation}
            pageCount={displayState.pageCount}
            totalCount={displayState.totalCount}
            onPageChange={historyHandlers.setCurrentPage}
          />
        </>
      ) : (
        <AccountTabEmptyState
          label={tabCopy.operations}
          title={`${tabCopy.operationsEmptyTitle.replace(
            ' pour le moment',
            '',
          )} ne correspond à votre recherche`}
          description={`Modifiez la recherche, la période ou le ${getOperationTypeFilterLabel(
            tabCopy.operation,
          )} pour retrouver des lignes.`}
          action={null}
        />
      )}
    </>
  );
}

function getOperationTypeFilterLabel(operationLabel: string) {
  return operationLabel.startsWith('o')
    ? `type d’${operationLabel}`
    : `type de ${operationLabel}`;
}

function getTransactionsDisplayState(input: {
  accountKind: PortfolioAccountKind;
  currentPage: number;
  filteredCount: number;
  filters: AccountHistoryFilterState;
  pageCount: number;
  paginatedTransactions: PortfolioTransactionSummary[];
  serverControls?: TransactionsUrlControls | undefined;
  serverHistory?: TransactionsServerHistory | undefined;
  transactions: PortfolioTransactionSummary[];
}) {
  if (input.serverHistory && input.serverControls) {
    const hasOptimisticFilters =
      getAccountHistoryPaginationResetKey(input.serverControls.filters) !==
      getAccountHistoryPaginationResetKey(input.serverHistory.filters);

    if (!hasOptimisticFilters) {
      return {
        currentPage: input.serverHistory.currentPage,
        filters: input.serverControls.filters,
        pageCount: input.serverHistory.pageCount,
        totalCount: input.serverHistory.totalCount,
        transactions: input.transactions,
      };
    }

    const transactions = getAccountHistoryFilteredItems({
      filters: input.serverControls.filters,
      getDate: (transaction) => transaction.executedAt,
      getOptionValue: (transaction) => transaction.kind,
      getSearchText: (transaction) =>
        getTransactionSearchText(input.accountKind, transaction),
      items: input.transactions,
    });

    return {
      currentPage: input.serverHistory.currentPage,
      filters: input.serverControls.filters,
      pageCount: input.serverHistory.pageCount,
      totalCount: transactions.length,
      transactions,
    };
  }

  return {
    currentPage: input.currentPage,
    filters: input.filters,
    pageCount: input.pageCount,
    totalCount: input.filteredCount,
    transactions: input.paginatedTransactions,
  };
}

function TransactionCreationActions({
  accountId,
  accountKind,
  accountOpenedAt,
  align = 'end',
  canUsePortfolioImports,
  currentPlan,
  mobileLayout = 'inline',
  onTransactionCreated,
  positions,
  transactionLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  align?: 'center' | 'end' | 'responsiveEnd';
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
  mobileLayout?: 'fullWidth' | 'inline';
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  transactionLimitReached: boolean;
}) {
  return (
    <div
      className={`gap-2 ${
        mobileLayout === 'fullWidth'
          ? 'flex w-full flex-col items-stretch sm:w-auto sm:flex-row sm:flex-wrap sm:items-center'
          : 'grid w-full grid-cols-2 items-stretch sm:flex sm:w-auto sm:flex-nowrap sm:items-center'
      } ${
        align === 'center'
          ? 'sm:justify-center'
          : align === 'responsiveEnd'
            ? 'sm:justify-start min-[72rem]:justify-end'
            : 'sm:justify-end'
      }`}
    >
      <PortfolioImportDialog
        accountId={accountId}
        canUsePortfolioImports={canUsePortfolioImports}
        currentPlan={currentPlan}
        kind={PORTFOLIO_IMPORT_KINDS.transactionsCsv}
        triggerClassName="w-full sm:w-auto"
        triggerLabel="Importer des opérations"
      />
      <AddPortfolioTransactionDialog
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        currentPlan={currentPlan}
        onTransactionCreated={onTransactionCreated}
        positions={positions}
        triggerClassName="w-full sm:w-auto"
        transactionLimitReached={transactionLimitReached}
      />
      <AddPortfolioCorporateActionDialog
        accountId={accountId}
        positions={positions}
        transactionLimitReached={transactionLimitReached}
      />
      <AddPortfolioArbitrageDialog
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        currentPlan={currentPlan}
        onTransactionsCreated={(createdTransactions) => {
          for (const transaction of createdTransactions) {
            onTransactionCreated?.(transaction);
          }
        }}
        positions={positions}
        transactionLimitReached={transactionLimitReached}
        triggerClassName="col-span-2 w-full sm:col-span-1 sm:w-auto"
      />
    </div>
  );
}

function getTransactionSearchText(
  accountKind: PortfolioAccountKind,
  transaction: PortfolioTransactionSummary,
) {
  return [
    getTransactionKindLabel(accountKind, transaction),
    transaction.assetLabel,
    transaction.assetSymbol,
    transaction.assetIsin,
    transaction.description,
    transaction.amount,
    transaction.quantity,
    transaction.unitPrice,
    transaction.feeAmount,
  ]
    .filter(Boolean)
    .join(' ');
}

function getTransactionKindFilterOptions(
  accountKind: PortfolioAccountKind,
  transactions: readonly PortfolioTransactionSummary[],
): AccountHistoryFilterOption[] {
  const optionsByKind = new Map<string, AccountHistoryFilterOption>();

  for (const transaction of transactions) {
    if (optionsByKind.has(transaction.kind)) {
      continue;
    }

    optionsByKind.set(transaction.kind, {
      label: getTransactionKindLabel(accountKind, transaction),
      value: transaction.kind,
    });
  }

  return Array.from(optionsByKind.values());
}
