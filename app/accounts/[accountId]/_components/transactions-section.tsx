/**
 * @fileoverview Transaction tab UI for the account detail route.
 */

import type { ReactNode } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_DIRECTIONS,
} from '@/lib/constants/portfolio';
import { getPortfolioTransactionKindDisplayLabel } from '@/lib/portfolio/portfolio-position-transaction-rules';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import {
  formatCurrency,
  formatDate,
  formatMonthYear,
  formatQuantity,
  formatSignedCurrency,
  getMonthKey,
} from './account-detail-formatters';
import {
  AccountHistoryFiltersBar,
  AccountHistoryPaginationFooter,
  getAccountHistoryPaginationResetKey,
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
  groupAccountDetailItems,
} from './account-detail-section-primitives';
import { AddPortfolioArbitrageDialog } from './add-portfolio-arbitrage-dialog';
import { AddPortfolioTransactionDialog } from './add-portfolio-transaction-dialog';
import {
  getAccountDetailSubjectCopy,
  getTransactionsEmptyDescription,
} from './account-detail-copy';
import { PortfolioTransactionRowActions } from './portfolio-transaction-row-actions';
import { PortfolioImportDialog } from './portfolio-import-dialog';

type TransactionsSectionProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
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
    filters: props.serverHistory?.filters ?? {
      endDate: '',
      optionValue: ALL_FILTER_VALUES,
      query: '',
      startDate: '',
    },
    keys: ACCOUNT_HISTORY_QUERY_KEYS.transactions,
    tabHash: getAccountDetailTabHash(ACCOUNT_DETAIL_TAB_VALUES.transactions),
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
  readOnly = false,
  onTransactionCreated,
  onTransactionDeleted,
  onTransactionUpdated,
  positions,
  serverHistory,
  serverControls,
  hasAnyTransactions,
  transactionKindOptions,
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
    currentPage,
    filteredCount: filteredTransactions.length,
    filters,
    pageCount,
    paginatedTransactions,
    serverControls,
    serverHistory,
    transactions,
  });
  const historyHandlers = getTransactionsHistoryHandlers({
    resetFilters,
    serverControls,
    serverHistory,
    setCurrentPage,
    setFilters,
  });
  const transactionsByMonth = groupTransactionsByMonth(
    displayState.transactions,
  );
  const visibleTransactionKindOptions =
    transactionKindOptions ??
    getTransactionKindFilterOptions(accountKind, transactions);
  const showsHistory = hasAnyTransactions ?? transactions.length > 0;
  const activePositionIds = new Set(positions.map((position) => position.id));
  const showsActionsColumn = !readOnly;
  const emptyDescription = getTransactionsEmptyDescription(accountKind);

  return (
    <section className="space-y-4">
      {showsHistory ? (
        <>
          <AccountHistoryFiltersBar
            action={
              readOnly ? null : (
                <div className="flex flex-wrap items-center gap-2">
                  <PortfolioImportDialog
                    accountId={accountId}
                    kind={PORTFOLIO_IMPORT_KINDS.transactionsCsv}
                    triggerLabel="Importer des opérations"
                  />
                  <AddPortfolioTransactionDialog
                    accountId={accountId}
                    accountKind={accountKind}
                    onTransactionCreated={onTransactionCreated}
                    positions={positions}
                  />
                  <AddPortfolioArbitrageDialog
                    accountId={accountId}
                    accountKind={accountKind}
                    onTransactionsCreated={(createdTransactions) => {
                      for (const transaction of createdTransactions) {
                        onTransactionCreated?.(transaction);
                      }
                    }}
                    positions={positions}
                  />
                </div>
              )
            }
            filters={displayState.filters}
            optionLabel="Opération"
            optionPlaceholder="Toutes les opérations"
            options={visibleTransactionKindOptions}
            searchLabel="Recherche"
            searchPlaceholder="Position, symbole, note..."
            onFiltersChange={historyHandlers.setFilters}
            onReset={historyHandlers.resetFilters}
          />

          {displayState.totalCount > 0 ? (
            <>
              <div className="space-y-3 lg:hidden">
                {transactionsByMonth.map(([monthKey, monthlyTransactions]) => (
                  <AccountHistoryGroupCard key={monthKey}>
                    <AccountHistoryGroupHeader
                      compact
                      label={formatMonthYear(
                        monthlyTransactions[0]!.executedAt,
                      )}
                      description={`${monthlyTransactions.length} opération${monthlyTransactions.length > 1 ? 's' : ''}`}
                      total={formatSignedCurrency(
                        getTransactionGroupTotal(monthlyTransactions),
                        monthlyTransactions[0]!.currency,
                      )}
                    />

                    <Accordion multiple className="gap-2">
                      {monthlyTransactions.map((transaction) => (
                        <TransactionMobileAccordionItem
                          accountId={accountId}
                          accountKind={accountKind}
                          activePositionIds={activePositionIds}
                          key={transaction.id}
                          positions={positions}
                          readOnly={readOnly}
                          transaction={transaction}
                          onTransactionDeleted={onTransactionDeleted}
                          onTransactionUpdated={onTransactionUpdated}
                        />
                      ))}
                    </Accordion>
                  </AccountHistoryGroupCard>
                ))}
              </div>

              <div className="hidden lg:block">
                <div className="space-y-4">
                  {transactionsByMonth.map(
                    ([monthKey, monthlyTransactions]) => (
                      <AccountHistoryGroupCard key={monthKey}>
                        <AccountHistoryGroupHeader
                          label={formatMonthYear(
                            monthlyTransactions[0]!.executedAt,
                          )}
                          description={`${monthlyTransactions.length} opération${monthlyTransactions.length > 1 ? 's' : ''}`}
                          total={formatSignedCurrency(
                            getTransactionGroupTotal(monthlyTransactions),
                            monthlyTransactions[0]!.currency,
                          )}
                        />

                        <Table
                          className="table-fixed"
                          containerClassName="rounded-none border-0 bg-transparent"
                        >
                          <TableHeader>
                            <TableRow className="border-border hover:bg-transparent">
                              <TableHead
                                className={`w-[12%] ${ACCOUNT_TABLE_LEADING_HEAD_CLASS}`}
                              >
                                Date
                              </TableHead>
                              <TableHead
                                className={`w-[14%] ${ACCOUNT_TABLE_HEAD_CLASS}`}
                              >
                                Opération
                              </TableHead>
                              <TableHead
                                className={`w-[28%] ${ACCOUNT_TABLE_HEAD_CLASS}`}
                              >
                                Détail
                              </TableHead>
                              <TableHead
                                className={`w-[18%] ${ACCOUNT_TABLE_HEAD_CLASS}`}
                              >
                                Note
                              </TableHead>
                              <TableHead
                                className={`w-[16%] ${ACCOUNT_TABLE_HEAD_CLASS} text-right`}
                              >
                                Montant
                              </TableHead>
                              {showsActionsColumn ? (
                                <TableHead
                                  className={`w-[12%] ${ACCOUNT_TABLE_LEADING_HEAD_CLASS} text-right`}
                                >
                                  Actions
                                </TableHead>
                              ) : null}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {monthlyTransactions.map((transaction) => (
                              <TableRow
                                key={transaction.id}
                                className="border-border"
                              >
                                <TableCell
                                  className={
                                    ACCOUNT_TABLE_LEADING_MUTED_CELL_CLASS
                                  }
                                >
                                  {formatDate(transaction.executedAt)}
                                </TableCell>
                                <TableCell className="px-4 py-4 whitespace-normal">
                                  <p className="font-medium text-white">
                                    {getTransactionKindLabel(
                                      accountKind,
                                      transaction,
                                    )}
                                  </p>
                                </TableCell>
                                <TableCell className="px-4 py-4 whitespace-normal text-muted-foreground">
                                  <TransactionDetailCell
                                    accountKind={accountKind}
                                    includeNote={false}
                                    isLinkedToArchivedPosition={isLinkedToArchivedPosition(
                                      transaction,
                                      activePositionIds,
                                    )}
                                    transaction={transaction}
                                  />
                                </TableCell>
                                <TableCell className="px-4 py-4 whitespace-normal text-muted-foreground">
                                  {transaction.description ?? '—'}
                                </TableCell>
                                <TableCell
                                  className={`px-4 py-4 text-right font-mono font-medium tabular-nums ${getTransactionAmountTone(
                                    transaction,
                                  )}`}
                                >
                                  {formatSignedTransactionAmount(transaction)}
                                </TableCell>
                                {showsActionsColumn ? (
                                  <TableCell
                                    className={ACCOUNT_TABLE_ACTION_CELL_CLASS}
                                  >
                                    {isLinkedToArchivedPosition(
                                      transaction,
                                      activePositionIds,
                                    ) ? null : (
                                      <div className="flex justify-end">
                                        <PortfolioTransactionRowActions
                                          accountId={accountId}
                                          accountKind={accountKind}
                                          onTransactionDeleted={
                                            onTransactionDeleted
                                          }
                                          onTransactionUpdated={
                                            onTransactionUpdated
                                          }
                                          positions={positions}
                                          transaction={transaction}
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
                    ),
                  )}
                </div>
              </div>
              <AccountHistoryPaginationFooter
                currentPage={displayState.currentPage}
                itemLabelPlural="opérations"
                itemLabelSingular="opération"
                pageCount={displayState.pageCount}
                totalCount={displayState.totalCount}
                onPageChange={historyHandlers.setCurrentPage}
              />
            </>
          ) : (
            <AccountTabEmptyState
              label="Opérations"
              title="Aucune opération ne correspond à votre recherche"
              description="Modifiez la recherche, la période ou le type d’opération pour retrouver des lignes."
              action={null}
            />
          )}
        </>
      ) : (
        <AccountTabEmptyState
          label="Opérations"
          title="Aucune opération pour le moment"
          description={emptyDescription}
          action={
            readOnly ? null : (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <PortfolioImportDialog
                  accountId={accountId}
                  kind={PORTFOLIO_IMPORT_KINDS.transactionsCsv}
                  triggerLabel="Importer des opérations"
                />
                <AddPortfolioTransactionDialog
                  accountId={accountId}
                  accountKind={accountKind}
                  onTransactionCreated={onTransactionCreated}
                  positions={positions}
                />
                <AddPortfolioArbitrageDialog
                  accountId={accountId}
                  accountKind={accountKind}
                  onTransactionsCreated={(createdTransactions) => {
                    for (const transaction of createdTransactions) {
                      onTransactionCreated?.(transaction);
                    }
                  }}
                  positions={positions}
                />
              </div>
            )
          }
        />
      )}
    </section>
  );
}

function getTransactionsDisplayState(input: {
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
    return {
      currentPage: input.serverHistory.currentPage,
      filters: input.serverControls.filters,
      pageCount: input.serverHistory.pageCount,
      totalCount: input.serverHistory.totalCount,
      transactions: input.transactions,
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

function getTransactionsHistoryHandlers(input: {
  resetFilters: () => void;
  serverControls?: TransactionsUrlControls | undefined;
  serverHistory?: TransactionsServerHistory | undefined;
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

function TransactionMobileAccordionItem({
  accountId,
  accountKind,
  activePositionIds,
  positions,
  readOnly,
  transaction,
  onTransactionDeleted,
  onTransactionUpdated,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  activePositionIds: ReadonlySet<string>;
  onTransactionDeleted?: ((transactionId: string) => void) | undefined;
  onTransactionUpdated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
  transaction: PortfolioTransactionSummary;
}) {
  const summaryLabel = getTransactionMobileSummaryLabel(transaction);
  const summaryHeading = getTransactionMobileSummaryHeading(
    accountKind,
    transaction,
  );
  const note = transaction.description?.trim() || null;
  const secondaryLabel = getVisibleTransactionMobileSecondaryLabel(
    transaction,
    summaryLabel,
    note,
  );
  const isArchivedLinkedTransaction = isLinkedToArchivedPosition(
    transaction,
    activePositionIds,
  );
  const showsActions = !readOnly && !isArchivedLinkedTransaction;
  const showsDetailDisclosure =
    shouldShowTransactionDetailDisclosure(transaction);

  return (
    <AccordionItem
      value={transaction.id}
      className="bg-app-surface-raised px-4 py-4 not-last:border-b-0"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium text-white">{summaryHeading}</p>
          <p className="text-sm text-muted-foreground">
            {formatDate(transaction.executedAt)}
          </p>
          {secondaryLabel ? (
            <p className="text-sm text-muted-foreground">{secondaryLabel}</p>
          ) : null}
          {isArchivedLinkedTransaction ? (
            <p className="pt-1 text-xs font-medium uppercase tracking-[0.12em] text-app-warning-text">
              {getArchivedLinkedTransactionLabel(accountKind)}
            </p>
          ) : null}
        </div>
        <div className="shrink-0">
          <p
            className={`pt-0.5 text-right font-mono text-sm font-medium tabular-nums ${getTransactionAmountTone(
              transaction,
            )}`}
          >
            {formatSignedTransactionAmount(transaction)}
          </p>
        </div>
      </div>

      <TransactionMobileVisibleRows
        accountId={accountId}
        accountKind={accountKind}
        positions={positions}
        showsActions={showsActions}
        transaction={transaction}
        onTransactionDeleted={onTransactionDeleted}
        onTransactionUpdated={onTransactionUpdated}
      />

      {showsDetailDisclosure ? (
        <>
          <div className="mt-4 border-t border-border/60 pt-3">
            <AccordionTrigger className="w-auto rounded-md px-0 py-0 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground hover:no-underline">
              Détails de l’opération
            </AccordionTrigger>
          </div>
          <AccordionContent className="pt-4">
            <TransactionDetailCell
              accountKind={accountKind}
              isLinkedToArchivedPosition={isArchivedLinkedTransaction}
              transaction={transaction}
              hidePrimaryLabel={Boolean(transaction.assetLabel)}
            />
          </AccordionContent>
        </>
      ) : null}
    </AccordionItem>
  );
}

function TransactionMobileVisibleRows({
  accountId,
  accountKind,
  positions,
  showsActions,
  transaction,
  onTransactionDeleted,
  onTransactionUpdated,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  onTransactionDeleted?: ((transactionId: string) => void) | undefined;
  onTransactionUpdated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  showsActions: boolean;
  transaction: PortfolioTransactionSummary;
}) {
  if (!showsActions) {
    return null;
  }

  return (
    <dl className="mt-4 grid gap-3 border-t border-border/60 pt-3 text-sm">
      {showsActions ? (
        <MobileMetricRow
          label="Actions"
          value={
            <PortfolioTransactionRowActions
              accountId={accountId}
              accountKind={accountKind}
              layout="inline"
              onTransactionDeleted={onTransactionDeleted}
              onTransactionUpdated={onTransactionUpdated}
              positions={positions}
              transaction={transaction}
            />
          }
        />
      ) : null}
    </dl>
  );
}

function shouldShowTransactionDetailDisclosure(
  transaction: PortfolioTransactionSummary,
) {
  const note = transaction.description?.trim();

  return (
    Boolean(note) ||
    (isPositionValuationTransaction(transaction) &&
      getTransactionDetailMetadataItems(transaction).length > 0)
  );
}

function getVisibleTransactionMobileSecondaryLabel(
  transaction: PortfolioTransactionSummary,
  summaryLabel: string | null,
  note: string | null,
) {
  if (
    summaryLabel &&
    summaryLabel !== transaction.assetLabel &&
    summaryLabel !== note
  ) {
    return summaryLabel;
  }

  return null;
}

function MobileMetricRow({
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

function TransactionDetailCell({
  accountKind,
  hidePrimaryLabel = false,
  includeNote = true,
  isLinkedToArchivedPosition,
  transaction,
}: {
  accountKind: PortfolioAccountKind;
  hidePrimaryLabel?: boolean;
  includeNote?: boolean;
  isLinkedToArchivedPosition: boolean;
  transaction: PortfolioTransactionSummary;
}) {
  if (!isPositionValuationTransaction(transaction)) {
    return (
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">
          {includeNote ? (transaction.description ?? '—') : '—'}
        </p>
        {isLinkedToArchivedPosition ? (
          <ArchivedPositionStatus accountKind={accountKind} />
        ) : null}
      </div>
    );
  }

  const metadataItems = getTransactionDetailMetadataItems(transaction, {
    includeNote,
  });

  return (
    <div className="space-y-1 whitespace-normal">
      {!hidePrimaryLabel ? (
        <p className="font-medium text-white">
          {transaction.assetLabel ?? transaction.description ?? '—'}
        </p>
      ) : null}
      {metadataItems.length > 0 ? (
        <dl className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {metadataItems.map((item) => (
            <div key={item.label} className="inline-flex gap-1">
              <dt>{item.label}</dt>
              <dd className="text-zinc-300">{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {isLinkedToArchivedPosition ? (
        <ArchivedPositionStatus accountKind={accountKind} />
      ) : null}
    </div>
  );
}

function ArchivedPositionStatus({
  accountKind,
}: {
  accountKind: PortfolioAccountKind;
}) {
  return (
    <p className="text-xs font-medium uppercase tracking-[0.12em] text-app-warning-text">
      {getArchivedLinkedTransactionLabel(accountKind)}
    </p>
  );
}

function groupTransactionsByMonth(
  transactions: readonly PortfolioTransactionSummary[],
) {
  return groupAccountDetailItems(transactions, (transaction) =>
    getMonthKey(transaction.executedAt),
  );
}

function getTransactionGroupTotal(
  transactions: readonly PortfolioTransactionSummary[],
) {
  return transactions.reduce(
    (total, transaction) => total + getTransactionSignedAmount(transaction),
    0,
  );
}

function getTransactionSignedAmount(transaction: PortfolioTransactionSummary) {
  const amount = Number(transaction.amount);
  const direction = PORTFOLIO_TRANSACTION_KIND_DIRECTIONS[transaction.kind];

  if (direction === 'credit') {
    return amount;
  }

  if (direction === 'debit') {
    return -amount;
  }

  return 0;
}

function formatSignedTransactionAmount(
  transaction: PortfolioTransactionSummary,
) {
  const direction = PORTFOLIO_TRANSACTION_KIND_DIRECTIONS[transaction.kind];

  if (direction === 'neutral') {
    return transaction.amount === '0.00'
      ? '—'
      : formatCurrency(transaction.amount, transaction.currency);
  }

  const sign = direction === 'credit' ? '+' : '-';

  return `${sign}${formatCurrency(transaction.amount, transaction.currency)}`;
}

function getTransactionAmountTone(transaction: PortfolioTransactionSummary) {
  const direction = PORTFOLIO_TRANSACTION_KIND_DIRECTIONS[transaction.kind];

  if (direction === 'neutral') {
    return 'text-white';
  }

  return direction === 'credit' ? 'text-accent' : 'text-red-300';
}

type TransactionMetadataItem = {
  label: string;
  value: string;
};

function getTransactionDetailMetadataItems(
  transaction: PortfolioTransactionSummary,
  { includeNote = true }: { includeNote?: boolean } = {},
) {
  return [
    includeNote
      ? createTransactionMetadataItem('Note', transaction.description?.trim())
      : null,
    createTransactionMetadataItem('Symbole', transaction.assetSymbol),
    getPositionOpeningQuantityMetadataItem(transaction),
    ...getTransactionQuantityAndPriceMetadataItems(transaction),
    getTransactionFeeMetadataItem(transaction),
  ].filter(isTransactionMetadataItem);
}

function getPositionOpeningQuantityMetadataItem(
  transaction: PortfolioTransactionSummary,
) {
  if (
    transaction.kind !== PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    !transaction.quantity
  ) {
    return null;
  }

  return createTransactionMetadataItem(
    getTransactionQuantityLabel(transaction),
    formatQuantity(transaction.quantity),
  );
}

function getTransactionQuantityAndPriceMetadataItems(
  transaction: PortfolioTransactionSummary,
) {
  if (!transaction.quantity || !transaction.unitPrice) {
    return [];
  }

  return [
    createTransactionMetadataItem(
      getTransactionQuantityLabel(transaction),
      formatQuantity(transaction.quantity),
    ),
    createTransactionMetadataItem(
      getTransactionUnitPriceLabel(transaction),
      formatCurrency(transaction.unitPrice, transaction.currency),
    ),
  ];
}

function getTransactionFeeMetadataItem(
  transaction: PortfolioTransactionSummary,
) {
  return createTransactionMetadataItem(
    'Frais',
    transaction.feeAmount
      ? formatCurrency(transaction.feeAmount, transaction.currency)
      : null,
  );
}

function getTransactionQuantityLabel(transaction: PortfolioTransactionSummary) {
  if (transaction.assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'Parts';
  }

  if (transaction.assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return 'Obligations';
  }

  if (transaction.assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return 'Quantité crypto';
  }

  return 'Quantité';
}

function getTransactionUnitPriceLabel(
  transaction: PortfolioTransactionSummary,
) {
  if (transaction.assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'Prix par part';
  }

  if (transaction.assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return 'Prix par obligation';
  }

  return 'Prix unitaire';
}

function createTransactionMetadataItem(
  label: string,
  value: string | null | undefined,
): TransactionMetadataItem | null {
  return value ? { label, value } : null;
}

function isTransactionMetadataItem(
  item: TransactionMetadataItem | null,
): item is TransactionMetadataItem {
  return item !== null;
}

function getTransactionMobileSummaryLabel(
  transaction: PortfolioTransactionSummary,
) {
  if (transaction.assetLabel) {
    return transaction.assetLabel;
  }

  if (!isPositionValuationTransaction(transaction)) {
    return transaction.description ?? null;
  }

  return null;
}

function getTransactionMobileSummaryHeading(
  accountKind: PortfolioAccountKind,
  transaction: PortfolioTransactionSummary,
) {
  const typeLabel = getTransactionKindLabel(accountKind, transaction);

  if (!transaction.assetLabel) {
    return typeLabel;
  }

  return `${typeLabel} · ${transaction.assetLabel}`;
}

function getTransactionKindLabel(
  accountKind: PortfolioAccountKind,
  transaction: PortfolioTransactionSummary,
) {
  return getPortfolioTransactionKindDisplayLabel(
    transaction.kind,
    transaction.assetType,
    accountKind,
  );
}

function getArchivedLinkedTransactionLabel(accountKind: PortfolioAccountKind) {
  return getAccountDetailSubjectCopy(accountKind).archivedLabel;
}

function isPositionValuationTransaction(
  transaction: PortfolioTransactionSummary,
) {
  return (
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function isLinkedToArchivedPosition(
  transaction: PortfolioTransactionSummary,
  activePositionIds: ReadonlySet<string>,
) {
  const positionId = transaction.portfolioPositionId;

  return Boolean(positionId && !activePositionIds.has(positionId));
}
