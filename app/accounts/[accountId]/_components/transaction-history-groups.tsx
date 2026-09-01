/**
 * @fileoverview Grouped transaction history list for account detail pages.
 */

import type { ReactNode } from 'react';

import {
  PORTFOLIO_CORPORATE_ACTION_KIND_LABELS,
  PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES,
} from '@/lib/constants/portfolio';
import { getPortfolioCorporateActionQuantityDifference } from '@/lib/portfolio/portfolio-corporate-action-math';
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
import type {
  PortfolioAccountKind,
  PortfolioCorporateActionSummary,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import {
  formatDate,
  formatCurrency,
  formatMonthYear,
  formatQuantity,
  formatSignedCurrency,
} from './account-detail-formatters';
import {
  ACCOUNT_TABLE_ACTION_CELL_CLASS,
  ACCOUNT_TABLE_HEAD_CLASS,
  ACCOUNT_TABLE_LEADING_HEAD_CLASS,
  ACCOUNT_TABLE_LEADING_MUTED_CELL_CLASS,
  AccountHistoryGroupCard,
  AccountHistoryGroupHeader,
} from './account-detail-section-primitives';
import { MobileDataRow } from './mobile-data-row';
import { PortfolioTransactionRowActions } from './portfolio-transaction-row-actions';
import { PortfolioCorporateActionRowActions } from './portfolio-corporate-action-row-actions';
import {
  formatSignedTransactionAmount,
  getArchivedLinkedTransactionLabel,
  getTransactionAmountTone,
  getTransactionDetailMetadataItems,
  getTransactionGroupTotal,
  getTransactionKindLabel,
  getTransactionMobileSummaryHeading,
  getTransactionMobileSummaryLabel,
  isLinkedToArchivedPosition,
  isPositionValuationTransaction,
  getPortfolioOperationDate,
  type groupPortfolioOperationsByMonth,
  type PortfolioOperationHistoryItem,
} from './transaction-display-helpers';

type TransactionMonthGroups = ReturnType<
  typeof groupPortfolioOperationsByMonth
>;

type TransactionHistoryGroupsProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  activePositionIds: ReadonlySet<string>;
  groups: TransactionMonthGroups;
  onTransactionDeleted?: ((transactionId: string) => void) | undefined;
  onTransactionUpdated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
};

/**
 * Renders transaction month groups in desktop table and compact mobile layouts.
 *
 * @param props Transaction group rendering inputs.
 * @returns Responsive transaction history groups.
 */
export function TransactionHistoryGroups(props: TransactionHistoryGroupsProps) {
  return (
    <>
      <TransactionHistoryMobileGroups {...props} />
      <TransactionHistoryDesktopGroups {...props} />
    </>
  );
}

function TransactionHistoryMobileGroups({
  accountId,
  accountKind,
  accountOpenedAt,
  activePositionIds,
  groups,
  onTransactionDeleted,
  onTransactionUpdated,
  positions,
  readOnly,
}: TransactionHistoryGroupsProps) {
  return (
    <div className="space-y-4 min-[75rem]:hidden">
      {groups.map(([monthKey, monthlyOperations]) => (
        <AccountHistoryGroupCard
          key={monthKey}
          className="overflow-visible rounded-none border-0 bg-transparent"
        >
          <TransactionMonthHeader
            accountKind={accountKind}
            compact
            operations={monthlyOperations}
          />

          <Accordion multiple className="gap-2">
            {monthlyOperations.map((operation) =>
              operation.type === 'TRANSACTION' ? (
                <TransactionMobileAccordionItem
                  accountId={accountId}
                  accountKind={accountKind}
                  accountOpenedAt={accountOpenedAt}
                  activePositionIds={activePositionIds}
                  key={operation.transaction.id}
                  positions={positions}
                  readOnly={readOnly}
                  transaction={operation.transaction}
                  onTransactionDeleted={onTransactionDeleted}
                  onTransactionUpdated={onTransactionUpdated}
                />
              ) : (
                <CorporateActionMobileAccordionItem
                  key={operation.action.id}
                  accountId={accountId}
                  accountKind={accountKind}
                  action={operation.action}
                  positions={positions}
                  readOnly={readOnly}
                />
              ),
            )}
          </Accordion>
        </AccountHistoryGroupCard>
      ))}
    </div>
  );
}

function TransactionHistoryDesktopGroups({
  accountId,
  accountKind,
  accountOpenedAt,
  activePositionIds,
  groups,
  onTransactionDeleted,
  onTransactionUpdated,
  positions,
  readOnly,
}: TransactionHistoryGroupsProps) {
  const showsActionsColumn = !readOnly;

  return (
    <div className="hidden min-[75rem]:block">
      <div className="space-y-4">
        {groups.map(([monthKey, monthlyOperations]) => (
          <AccountHistoryGroupCard key={monthKey}>
            <TransactionMonthHeader
              accountKind={accountKind}
              operations={monthlyOperations}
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
                  <TableHead className={`w-[14%] ${ACCOUNT_TABLE_HEAD_CLASS}`}>
                    Opération
                  </TableHead>
                  <TableHead className={`w-[28%] ${ACCOUNT_TABLE_HEAD_CLASS}`}>
                    Détail
                  </TableHead>
                  <TableHead className={`w-[18%] ${ACCOUNT_TABLE_HEAD_CLASS}`}>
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
                {monthlyOperations.map((operation) =>
                  operation.type === 'TRANSACTION' ? (
                    <TransactionDesktopRow
                      accountId={accountId}
                      accountKind={accountKind}
                      accountOpenedAt={accountOpenedAt}
                      activePositionIds={activePositionIds}
                      key={operation.transaction.id}
                      onTransactionDeleted={onTransactionDeleted}
                      onTransactionUpdated={onTransactionUpdated}
                      positions={positions}
                      showsActionsColumn={showsActionsColumn}
                      transaction={operation.transaction}
                    />
                  ) : (
                    <CorporateActionDesktopRow
                      key={operation.action.id}
                      accountId={accountId}
                      accountKind={accountKind}
                      action={operation.action}
                      positions={positions}
                      showsActionsColumn={showsActionsColumn}
                    />
                  ),
                )}
              </TableBody>
            </Table>
          </AccountHistoryGroupCard>
        ))}
      </div>
    </div>
  );
}

function TransactionMonthHeader({
  accountKind,
  compact = false,
  operations,
}: {
  accountKind: PortfolioAccountKind;
  compact?: boolean;
  operations: PortfolioOperationHistoryItem[];
}) {
  const currency = getOperationGroupCurrency(operations);
  return (
    <AccountHistoryGroupHeader
      compact={compact}
      label={formatMonthYear(getPortfolioOperationDate(operations[0]!))}
      description={`${operations.length} opération${operations.length > 1 ? 's' : ''}`}
      total={formatSignedCurrency(
        getOperationGroupTotal(accountKind, operations),
        currency,
      )}
    />
  );
}

function getOperationGroupCurrency(
  operations: PortfolioOperationHistoryItem[],
) {
  return (
    operations.find(
      (
        operation,
      ): operation is Extract<
        PortfolioOperationHistoryItem,
        { type: 'TRANSACTION' }
      > => operation.type === 'TRANSACTION',
    )?.transaction.currency ?? 'EUR'
  );
}

function getOperationGroupTotal(
  accountKind: PortfolioAccountKind,
  operations: PortfolioOperationHistoryItem[],
) {
  return operations.reduce((total, operation) => {
    if (operation.type === 'TRANSACTION') {
      return (
        total + getTransactionGroupTotal(accountKind, [operation.transaction])
      );
    }
    return total + Number(operation.action.cashInLieuAmount ?? 0);
  }, 0);
}

function CorporateActionDesktopRow({
  accountId,
  accountKind,
  action,
  positions,
  showsActionsColumn,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  action: PortfolioCorporateActionSummary;
  positions: PortfolioPositionHoldingSummary[];
  showsActionsColumn: boolean;
}) {
  return (
    <TableRow className="border-border">
      <TableCell className={ACCOUNT_TABLE_LEADING_MUTED_CELL_CLASS}>
        {formatDate(action.effectiveAt)}
      </TableCell>
      <TableCell className="px-4 py-4 whitespace-normal">
        <p className="font-medium text-foreground">
          {PORTFOLIO_CORPORATE_ACTION_KIND_LABELS[action.kind]}
        </p>
      </TableCell>
      <TableCell className="px-4 py-4 whitespace-normal text-muted-foreground">
        <CorporateActionDetail action={action} />
      </TableCell>
      <TableCell className="px-4 py-4 whitespace-normal text-muted-foreground">
        {action.description ?? '—'}
      </TableCell>
      <TableCell
        className={`px-4 py-4 text-right font-mono font-medium tabular-nums ${
          action.cashInLieuAmount ? 'text-accent' : 'text-muted-foreground'
        }`}
      >
        {action.cashInLieuAmount
          ? `+${formatCurrency(action.cashInLieuAmount, 'EUR')}`
          : '—'}
      </TableCell>
      {showsActionsColumn ? (
        <TableCell className={ACCOUNT_TABLE_ACTION_CELL_CLASS}>
          <div className="flex justify-end">
            <PortfolioCorporateActionRowActions
              accountId={accountId}
              accountKind={accountKind}
              action={action}
              positions={positions}
            />
          </div>
        </TableCell>
      ) : null}
    </TableRow>
  );
}

function CorporateActionDetail({
  action,
}: {
  action: PortfolioCorporateActionSummary;
}) {
  const fraction = getCorporateActionCashInLieuFraction(action);
  return (
    <div className="space-y-1">
      <p className="font-medium text-foreground">{action.positionLabel}</p>
      <p>
        Ratio {action.ratioNumerator}/{action.ratioDenominator}
        {' · '}Quantité finale {formatQuantity(action.resultingQuantity)}
      </p>
      <p className="text-xs">
        {action.resultingQuantitySource ===
        PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.reported
          ? 'Indiquée sur le relevé'
          : 'Calculée à partir du ratio'}
        {fraction ? ` · Soulte pour ${formatQuantity(fraction)} part` : ''}
      </p>
    </div>
  );
}

function getCorporateActionCashInLieuFraction(
  action: PortfolioCorporateActionSummary,
) {
  if (!action.cashInLieuAmount || !action.theoreticalQuantity) return null;
  const difference = getPortfolioCorporateActionQuantityDifference(
    action.theoreticalQuantity,
    action.resultingQuantity,
  );
  return difference.kind === 'MISSING' ? difference.quantity : null;
}

function TransactionDesktopRow({
  accountId,
  accountKind,
  accountOpenedAt,
  activePositionIds,
  onTransactionDeleted,
  onTransactionUpdated,
  positions,
  showsActionsColumn,
  transaction,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  activePositionIds: ReadonlySet<string>;
  onTransactionDeleted?: ((transactionId: string) => void) | undefined;
  onTransactionUpdated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  showsActionsColumn: boolean;
  transaction: PortfolioTransactionSummary;
}) {
  const isArchivedLinkedTransaction = isLinkedToArchivedPosition(
    transaction,
    activePositionIds,
  );

  return (
    <TableRow className="border-border">
      <TableCell className={ACCOUNT_TABLE_LEADING_MUTED_CELL_CLASS}>
        {formatDate(transaction.executedAt)}
      </TableCell>
      <TableCell className="px-4 py-4 whitespace-normal">
        <p className="font-medium text-foreground">
          {getTransactionKindLabel(accountKind, transaction)}
        </p>
      </TableCell>
      <TableCell className="px-4 py-4 whitespace-normal text-muted-foreground">
        <TransactionDetailCell
          accountKind={accountKind}
          includeNote={false}
          isLinkedToArchivedPosition={isArchivedLinkedTransaction}
          transaction={transaction}
        />
      </TableCell>
      <TableCell className="px-4 py-4 whitespace-normal text-muted-foreground">
        {transaction.description ?? '—'}
      </TableCell>
      <TableCell
        className={`px-4 py-4 text-right font-mono font-medium tabular-nums ${getTransactionAmountTone(
          accountKind,
          transaction,
        )}`}
      >
        {formatSignedTransactionAmount(accountKind, transaction)}
      </TableCell>
      {showsActionsColumn ? (
        <TableCell className={ACCOUNT_TABLE_ACTION_CELL_CLASS}>
          {isArchivedLinkedTransaction ? null : (
            <div className="flex justify-end">
              <PortfolioTransactionRowActions
                accountId={accountId}
                accountKind={accountKind}
                accountOpenedAt={accountOpenedAt}
                onTransactionDeleted={onTransactionDeleted}
                onTransactionUpdated={onTransactionUpdated}
                positions={positions}
                transaction={transaction}
              />
            </div>
          )}
        </TableCell>
      ) : null}
    </TableRow>
  );
}

function TransactionMobileAccordionItem({
  accountId,
  accountKind,
  accountOpenedAt,
  activePositionIds,
  positions,
  readOnly,
  transaction,
  onTransactionDeleted,
  onTransactionUpdated,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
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
      className="overflow-hidden rounded-xl border border-border bg-card px-4 py-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium text-foreground">
            {summaryHeading}
          </p>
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
              accountKind,
              transaction,
            )}`}
          >
            {formatSignedTransactionAmount(accountKind, transaction)}
          </p>
        </div>
      </div>

      <TransactionMobileVisibleRows
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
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

function CorporateActionMobileAccordionItem({
  accountId,
  accountKind,
  action,
  positions,
  readOnly,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  action: PortfolioCorporateActionSummary;
  positions: PortfolioPositionHoldingSummary[];
  readOnly: boolean;
}) {
  return (
    <AccordionItem
      value={action.id}
      className="overflow-hidden rounded-xl border border-border bg-card px-4 py-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium text-foreground">
            {PORTFOLIO_CORPORATE_ACTION_KIND_LABELS[action.kind]} ·{' '}
            {action.positionLabel}
          </p>
          <p className="text-sm text-muted-foreground">
            {formatDate(action.effectiveAt)}
          </p>
          <p className="text-sm text-muted-foreground">
            Ratio {action.ratioNumerator}/{action.ratioDenominator} · quantité{' '}
            {formatQuantity(action.resultingQuantity)}
          </p>
        </div>
        <p
          className={`shrink-0 pt-0.5 text-right font-mono text-sm font-medium tabular-nums ${
            action.cashInLieuAmount ? 'text-accent' : 'text-muted-foreground'
          }`}
        >
          {action.cashInLieuAmount
            ? `+${formatCurrency(action.cashInLieuAmount, 'EUR')}`
            : '—'}
        </p>
      </div>
      {!readOnly ? (
        <dl className="mt-4 grid gap-3 border-t border-border/60 pt-3 text-sm">
          <MobileMetricRow
            label="Actions"
            value={
              <PortfolioCorporateActionRowActions
                accountId={accountId}
                accountKind={accountKind}
                action={action}
                layout="inline"
                positions={positions}
              />
            }
          />
        </dl>
      ) : null}
      <div className="mt-4 border-t border-border/60 pt-3">
        <AccordionTrigger className="w-auto rounded-md px-0 py-0 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground hover:no-underline">
          Détails de l’opération
        </AccordionTrigger>
      </div>
      <AccordionContent className="pt-4">
        <CompactCorporateActionDetails action={action} />
      </AccordionContent>
    </AccordionItem>
  );
}

function CompactCorporateActionDetails({
  action,
}: {
  action: PortfolioCorporateActionSummary;
}) {
  return (
    <div className="space-y-3 border-t border-border/60 pt-3 text-sm text-muted-foreground">
      <CorporateActionDetail action={action} />
      <dl className="grid gap-3">
        <MobileDataRow
          label="Note"
          value={
            <span className="block min-w-0 break-all whitespace-normal text-foreground">
              {action.description ?? '—'}
            </span>
          }
        />
      </dl>
    </div>
  );
}

function TransactionMobileVisibleRows({
  accountId,
  accountKind,
  accountOpenedAt,
  positions,
  showsActions,
  transaction,
  onTransactionDeleted,
  onTransactionUpdated,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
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
      <MobileMetricRow
        label="Actions"
        value={
          <PortfolioTransactionRowActions
            accountId={accountId}
            accountKind={accountKind}
            accountOpenedAt={accountOpenedAt}
            layout="inline"
            onTransactionDeleted={onTransactionDeleted}
            onTransactionUpdated={onTransactionUpdated}
            positions={positions}
            transaction={transaction}
          />
        }
      />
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
      <dd className="shrink-0 text-right font-medium text-foreground">
        {value}
      </dd>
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
        <p className="font-medium text-foreground">
          {transaction.assetLabel ?? transaction.description ?? '—'}
        </p>
      ) : null}
      {metadataItems.length > 0 ? (
        <dl className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {metadataItems.map((item) => (
            <div key={item.label} className="inline-flex gap-1">
              <dt>{item.label}</dt>
              <dd className="text-muted-foreground">{item.value}</dd>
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
