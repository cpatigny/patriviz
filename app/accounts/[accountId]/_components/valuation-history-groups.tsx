/**
 * @fileoverview Grouped valuation history list for account detail pages.
 */

import { type ReactNode } from 'react';

import { StatusAlert } from '@/components/ui/status-alert';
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
  PortfolioPositionHoldingSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { formatCurrency, formatDate } from './account-detail-formatters';
import { getAccountDetailSubjectCopy } from './account-detail-copy';
import {
  ACCOUNT_TABLE_ACTION_CELL_CLASS,
  ACCOUNT_TABLE_HEAD_CLASS,
  ACCOUNT_TABLE_LEADING_HEAD_CLASS,
  ACCOUNT_TABLE_LEADING_MUTED_CELL_CLASS,
  AccountHistoryGroupCard,
  AccountHistoryGroupHeader,
} from './account-detail-section-primitives';
import { AddPortfolioValuationDialog } from './add-portfolio-valuation-dialog';
import { PortfolioValuationRowActions } from './portfolio-valuation-row-actions';
import {
  formatMissingPositionLabels,
  formatSubjectCount,
  getCompactValuationGroupDescription,
  getValuationGroupDescription,
  getValuationGroupTotal,
  getValuationSnapshotMetadata,
  isLinkedToArchivedPosition,
  shouldShowValuationCoverageNotice,
  type getValuationGroups,
} from './valuation-display-helpers';

type ValuationHistoryGroup = ReturnType<typeof getValuationGroups>[number];

type ValuationHistoryGroupsProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  activePositionIds: Set<string>;
  currency: string;
  displayHasActiveFilters: boolean;
  groups: ValuationHistoryGroup[];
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
  valuationLimitReached?: boolean;
};

/**
 * Renders valuation groups in desktop table and compact mobile layouts.
 *
 * @param props Valuation group rendering inputs.
 * @returns Responsive valuation history groups.
 */
export function ValuationHistoryGroups(props: ValuationHistoryGroupsProps) {
  return (
    <>
      <ValuationHistoryDesktopGroups {...props} />
      <ValuationHistoryMobileGroups {...props} />
    </>
  );
}

function ValuationHistoryDesktopGroups({
  accountId,
  accountKind,
  accountOpenedAt,
  activePositionIds,
  currency,
  displayHasActiveFilters,
  groups,
  onValuationDeleted,
  onValuationUpdated,
  onValuationsCreated,
  readOnly,
  valuationLimitReached = false,
}: ValuationHistoryGroupsProps) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const showsActionsColumn = !readOnly;

  return (
    <div className="hidden space-y-4 min-[75rem]:block">
      {groups.map((group) => (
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
                accountOpenedAt={accountOpenedAt}
                dateKey={group.dateKey}
                missingPositions={group.missingPositions}
                onValuationsCreated={onValuationsCreated}
                valuationLimitReached={valuationLimitReached}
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
                <TableHead className={`w-[34%] ${ACCOUNT_TABLE_HEAD_CLASS}`}>
                  {subjectCopy.positionColumnLabel}
                </TableHead>
                <TableHead className={`w-[28%] ${ACCOUNT_TABLE_HEAD_CLASS}`}>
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
                <TableRow key={snapshot.id} className="border-border">
                  <TableCell className={ACCOUNT_TABLE_LEADING_MUTED_CELL_CLASS}>
                    {formatDate(snapshot.valuedAt)}
                  </TableCell>
                  <TableCell className="px-4 py-4 whitespace-normal">
                    <p className="font-medium leading-5 text-foreground">
                      {snapshot.positionLabel}
                    </p>
                    {isLinkedToArchivedPosition(snapshot, activePositionIds) ? (
                      <ArchivedPositionStatus
                        label={subjectCopy.archivedLabel}
                      />
                    ) : null}
                  </TableCell>
                  <TableCell className="px-4 py-4 text-sm leading-5 text-muted-foreground">
                    {getValuationSnapshotMetadata(accountKind, snapshot) || '-'}
                  </TableCell>
                  <TableCell className="px-4 py-4 text-right font-mono text-sm font-medium tabular-nums text-foreground">
                    {formatCurrency(snapshot.value, currency)}
                  </TableCell>
                  {showsActionsColumn ? (
                    <TableCell className={ACCOUNT_TABLE_ACTION_CELL_CLASS}>
                      {isLinkedToArchivedPosition(
                        snapshot,
                        activePositionIds,
                      ) ? null : (
                        <div className="flex justify-end">
                          <PortfolioValuationRowActions
                            accountId={accountId}
                            accountKind={accountKind}
                            accountOpenedAt={accountOpenedAt}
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
  );
}

function ValuationHistoryMobileGroups({
  accountId,
  accountKind,
  accountOpenedAt,
  activePositionIds,
  currency,
  displayHasActiveFilters,
  groups,
  onValuationDeleted,
  onValuationUpdated,
  onValuationsCreated,
  readOnly,
  valuationLimitReached = false,
}: ValuationHistoryGroupsProps) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

  return (
    <div className="space-y-4 min-[75rem]:hidden">
      {groups.map((group) => (
        <AccountHistoryGroupCard
          key={group.dateKey}
          className="overflow-visible rounded-none border-0 bg-transparent"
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
                accountOpenedAt={accountOpenedAt}
                dateKey={group.dateKey}
                missingPositions={group.missingPositions}
                onValuationsCreated={onValuationsCreated}
                valuationLimitReached={valuationLimitReached}
              />
            ) : null}
          </AccountHistoryGroupHeader>

          <div className="space-y-2">
            {group.snapshots.map((snapshot) => (
              <article
                key={snapshot.id}
                className="space-y-4 rounded-xl border border-border bg-card px-4 py-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium text-foreground">
                      {snapshot.positionLabel}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(snapshot.valuedAt)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {getValuationSnapshotMetadata(accountKind, snapshot)}
                    </p>
                    {isLinkedToArchivedPosition(snapshot, activePositionIds) ? (
                      <ArchivedPositionStatus
                        label={subjectCopy.archivedLabel}
                      />
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <p className="text-right font-mono text-sm font-medium tabular-nums text-foreground">
                      {formatCurrency(snapshot.value, currency)}
                    </p>
                  </div>
                </div>

                {!readOnly &&
                !isLinkedToArchivedPosition(snapshot, activePositionIds) ? (
                  <dl className="grid gap-3 border-t border-border/60 pt-3 text-sm">
                    <ValuationMobileMetricRow
                      label="Actions"
                      value={
                        <PortfolioValuationRowActions
                          accountId={accountId}
                          accountKind={accountKind}
                          accountOpenedAt={accountOpenedAt}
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
      <dd className="shrink-0 text-right font-medium text-foreground">
        {value}
      </dd>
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
  accountOpenedAt,
  dateKey,
  missingPositions,
  onValuationsCreated,
  valuationLimitReached,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  dateKey: string;
  missingPositions: PortfolioPositionHoldingSummary[];
  onValuationsCreated?:
    | ((snapshots: PortfolioValuationSnapshotSummary[]) => void)
    | undefined;
  valuationLimitReached: boolean;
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
          accountOpenedAt={accountOpenedAt}
          description={`Renseignez les ${formatSubjectCount(subjectCopy.singular, 2)} manquants pour compléter cette date de valorisation. Les valeurs déjà enregistrées sur cette date ne sont pas modifiées.`}
          initialValuedAt={dateKey}
          onValuationsCreated={onValuationsCreated}
          positions={missingPositions}
          valuationLimitReached={valuationLimitReached}
          title="Compléter la valorisation"
          triggerLabel="Compléter cette date"
          triggerVariant="warning"
        />
      }
    />
  );
}
