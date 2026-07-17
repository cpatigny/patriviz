'use client';

/**
 * @fileoverview Compact row actions for one existing manual valuation
 * snapshot.
 */

import { EditDeleteRowActions } from '@/components/ui/edit-delete-row-actions';
import type {
  PortfolioAccountKind,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { DeletePortfolioValuationButton } from './delete-portfolio-valuation-button';
import { EditPortfolioValuationDialog } from './edit-portfolio-valuation-dialog';
import { useEditDeleteRowActionDisclosures } from '../_hooks/use-row-action-disclosures';

type PortfolioValuationRowActionsProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  layout?: 'inline' | 'menu';
  onValuationDeleted?: ((snapshotId: string) => void) | undefined;
  onValuationUpdated?:
    | ((
        snapshot: PortfolioValuationSnapshotSummary,
        deletedSnapshotIds: string[],
      ) => void)
    | undefined;
  snapshot: PortfolioValuationSnapshotSummary;
};

/**
 * Compact actions menu for one valuation snapshot row.
 */
export function PortfolioValuationRowActions({
  accountId,
  accountKind,
  accountOpenedAt,
  layout = 'menu',
  onValuationDeleted,
  onValuationUpdated,
  snapshot,
}: PortfolioValuationRowActionsProps) {
  const { deleteOpen, editOpen, setDeleteOpen, setEditOpen } =
    useEditDeleteRowActionDisclosures();

  return (
    <>
      <EditDeleteRowActions
        deleteLabel={`Supprimer la valorisation de ${snapshot.positionLabel}`}
        editLabel={`Modifier la valorisation de ${snapshot.positionLabel}`}
        layout={layout}
        menuLabel={`Ouvrir les actions pour ${snapshot.positionLabel}`}
        onDelete={() => setDeleteOpen(true)}
        onEdit={() => setEditOpen(true)}
      />

      <EditPortfolioValuationDialog
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        hideTrigger
        onOpenChange={setEditOpen}
        onValuationUpdated={onValuationUpdated}
        open={editOpen}
        snapshot={snapshot}
      />
      <DeletePortfolioValuationButton
        accountId={accountId}
        hideTrigger
        onOpenChange={setDeleteOpen}
        onValuationDeleted={onValuationDeleted}
        open={deleteOpen}
        snapshotId={snapshot.id}
        snapshotLabel={snapshot.positionLabel}
      />
    </>
  );
}
