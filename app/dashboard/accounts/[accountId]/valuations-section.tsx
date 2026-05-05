/**
 * @fileoverview Valuation tab UI for the account detail route.
 */

import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PORTFOLIO_POSITION_ASSET_TYPE_LABELS } from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import {
  formatCurrency,
  formatDate,
  getDateKey,
} from './account-detail-formatters';
import { AddPortfolioValuationDialog } from './add-portfolio-valuation-dialog';
import { ArchivedHistoryActionIndicator } from './archived-history-action-indicator';
import { MobileDataRow } from './mobile-data-row';
import { PortfolioValuationRowActions } from './portfolio-valuation-row-actions';

type ValuationHistorySectionProps = {
  accountId: string;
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
  positions: PortfolioPositionSummary[];
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
};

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
export function ValuationHistorySection({
  accountId,
  currency,
  readOnly = false,
  onValuationDeleted,
  onValuationUpdated,
  onValuationsCreated,
  positions,
  valuationSnapshots,
}: ValuationHistorySectionProps) {
  const snapshotsByDate = groupValuationSnapshotsByDate(valuationSnapshots);
  const editablePositionIds = new Set(positions.map((position) => position.id));
  const showsActionsColumn = !readOnly;

  return (
    <section className="space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Badge size="pill" className="normal-case tracking-normal">
          {valuationSnapshots.length} valorisation
          {valuationSnapshots.length > 1 ? 's' : ''}
        </Badge>
        {readOnly ? null : (
          <AddPortfolioValuationDialog
            accountId={accountId}
            onValuationsCreated={onValuationsCreated}
            positions={positions}
          />
        )}
      </div>

      {valuationSnapshots.length > 0 ? (
        <div className="space-y-4">
          <div className="hidden space-y-4 min-[900px]:block">
            {snapshotsByDate.map(([dateKey, datedSnapshots]) => (
              <section
                key={dateKey}
                className="overflow-hidden rounded-[24px] border border-border bg-card"
              >
                <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
                  <div>
                    <CardLabel>
                      Point du {formatDate(datedSnapshots[0]!.valuedAt)}
                    </CardLabel>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {datedSnapshots.length} position
                      {datedSnapshots.length > 1 ? 's' : ''} valorisée
                      {datedSnapshots.length > 1 ? 's' : ''}
                    </p>
                  </div>
                  <p className="text-right text-sm font-medium text-white">
                    {formatCurrency(
                      getValuationGroupTotal(datedSnapshots),
                      currency,
                    )}
                  </p>
                </div>

                <Table
                  className="table-fixed"
                  containerClassName="rounded-none border-0 bg-transparent"
                >
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="w-[14%] px-6 py-4 text-muted-foreground">
                        Date
                      </TableHead>
                      <TableHead className="w-[44%] px-4 py-4 text-muted-foreground">
                        Position
                      </TableHead>
                      <TableHead className="w-[18%] px-4 py-4 text-muted-foreground">
                        Détail
                      </TableHead>
                      <TableHead className="w-[14%] px-4 py-4 text-right text-muted-foreground">
                        Valeur
                      </TableHead>
                      {showsActionsColumn ? (
                        <TableHead className="w-[10%] px-6 py-4 text-right text-muted-foreground">
                          Actions
                        </TableHead>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {datedSnapshots.map((snapshot) => (
                      <TableRow key={snapshot.id} className="border-border">
                        <TableCell className="px-6 py-4 text-muted-foreground">
                          {formatDate(snapshot.valuedAt)}
                        </TableCell>
                        <TableCell className="px-4 py-4 whitespace-normal">
                          <p className="font-medium text-white">
                            {snapshot.positionLabel}
                          </p>
                        </TableCell>
                        <TableCell className="px-4 py-4 text-sm text-muted-foreground">
                          {getValuationSnapshotMetadata(snapshot) || '—'}
                        </TableCell>
                        <TableCell className="px-4 py-4 text-right text-sm font-medium text-white">
                          {formatCurrency(snapshot.value, currency)}
                        </TableCell>
                        {showsActionsColumn ? (
                          <TableCell className="px-6 py-4 text-right">
                            <div className="flex justify-end">
                              {canMutateValuationSnapshot(
                                snapshot,
                                editablePositionIds,
                              ) ? (
                                <PortfolioValuationRowActions
                                  accountId={accountId}
                                  onValuationDeleted={onValuationDeleted}
                                  onValuationUpdated={onValuationUpdated}
                                  snapshot={snapshot}
                                />
                              ) : (
                                <ArchivedHistoryActionIndicator />
                              )}
                            </div>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </section>
            ))}
          </div>

          <div className="space-y-2 min-[900px]:hidden">
            {snapshotsByDate.map(([dateKey, datedSnapshots]) => (
              <section
                key={dateKey}
                className="overflow-hidden rounded-xl border border-border bg-card"
              >
                <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
                  <div>
                    <CardLabel>
                      Point du {formatDate(datedSnapshots[0]!.valuedAt)}
                    </CardLabel>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {datedSnapshots.length} position
                      {datedSnapshots.length > 1 ? 's' : ''}
                    </p>
                  </div>
                  <p className="text-right text-sm font-medium text-white">
                    {formatCurrency(
                      getValuationGroupTotal(datedSnapshots),
                      currency,
                    )}
                  </p>
                </div>

                <div className="divide-y divide-border">
                  {datedSnapshots.map((snapshot) => (
                    <article key={snapshot.id} className="space-y-3 px-5 py-4">
                      <div className="flex items-start justify-between gap-4">
                        <p className="min-w-0 text-sm font-medium text-white">
                          {snapshot.positionLabel}
                        </p>
                        <p className="shrink-0 text-right text-sm font-medium text-white">
                          {formatCurrency(snapshot.value, currency)}
                        </p>
                      </div>

                      <dl className="space-y-3">
                        <div className="text-sm text-muted-foreground">
                          {
                            PORTFOLIO_POSITION_ASSET_TYPE_LABELS[
                              snapshot.positionAssetType
                            ]
                          }
                        </div>
                        {snapshot.positionSymbol ? (
                          <MobileDataRow
                            label="Symbole"
                            value={
                              <span className="text-sm text-muted-foreground">
                                {snapshot.positionSymbol}
                              </span>
                            }
                          />
                        ) : null}
                        {!readOnly ? (
                          <div>
                            {canMutateValuationSnapshot(
                              snapshot,
                              editablePositionIds,
                            ) ? (
                              <PortfolioValuationRowActions
                                accountId={accountId}
                                layout="inline"
                                onValuationDeleted={onValuationDeleted}
                                onValuationUpdated={onValuationUpdated}
                                snapshot={snapshot}
                              />
                            ) : (
                              <ArchivedHistoryActionIndicator layout="inline" />
                            )}
                          </div>
                        ) : null}
                      </dl>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <Card className="px-6 py-8">
          <div className="mx-auto max-w-2xl text-center">
            <CardLabel size="md">Valorisations</CardLabel>
            <CardTitle size="xl" className="mt-3">
              Aucune valorisation pour le moment
            </CardTitle>
            <CardDescription size="lg" className="mt-3">
              Enregistrez la valeur d’une position à une date donnée, puis
              ajoutez-en d’autres au fil du temps pour suivre l’évolution
              globale du compte.
            </CardDescription>
            {readOnly ? null : (
              <div className="mt-6 flex justify-center">
                <AddPortfolioValuationDialog
                  accountId={accountId}
                  onValuationsCreated={onValuationsCreated}
                  positions={positions}
                />
              </div>
            )}
          </div>
        </Card>
      )}
    </section>
  );
}

function getValuationSnapshotMetadata(
  snapshot: PortfolioValuationSnapshotSummary,
) {
  return [
    PORTFOLIO_POSITION_ASSET_TYPE_LABELS[snapshot.positionAssetType],
    snapshot.positionSymbol,
  ]
    .filter(Boolean)
    .join(' · ');
}

function groupValuationSnapshotsByDate(
  snapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  const groupedSnapshots = new Map<
    string,
    PortfolioValuationSnapshotSummary[]
  >();

  for (const snapshot of snapshots) {
    const dayKey = getDateKey(snapshot.valuedAt);
    const existingSnapshots = groupedSnapshots.get(dayKey);

    if (existingSnapshots) {
      existingSnapshots.push(snapshot);
      continue;
    }

    groupedSnapshots.set(dayKey, [snapshot]);
  }

  return Array.from(groupedSnapshots.entries());
}

function getValuationGroupTotal(
  snapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  return snapshots
    .reduce((total, snapshot) => total + Number(snapshot.value), 0)
    .toFixed(2);
}

function canMutateValuationSnapshot(
  snapshot: PortfolioValuationSnapshotSummary,
  editablePositionIds: ReadonlySet<string>,
) {
  return editablePositionIds.has(snapshot.portfolioPositionId);
}
