'use client';

/**
 * @fileoverview Compact row actions for one existing manual valuation
 * snapshot.
 */

import { Pencil, Trash2 } from 'lucide-react';

import {
  InlineRowActionButton,
  InlineRowActionGroup,
  RowActionsMenu,
  RowActionsMenuItem,
} from '@/components/ui/row-actions';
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
      {layout === 'menu' ? (
        <RowActionsMenu
          label={`Ouvrir les actions pour ${snapshot.positionLabel}`}
        >
          <RowActionsMenuItem
            icon={<Pencil aria-hidden="true" />}
            onClick={() => setEditOpen(true)}
          >
            Modifier
          </RowActionsMenuItem>
          <RowActionsMenuItem
            icon={<Trash2 aria-hidden="true" />}
            variant="destructive"
            onClick={() => setDeleteOpen(true)}
          >
            Supprimer
          </RowActionsMenuItem>
        </RowActionsMenu>
      ) : (
        <InlineRowActionGroup>
          <InlineRowActionButton
            label={`Modifier la valorisation de ${snapshot.positionLabel}`}
            onClick={() => setEditOpen(true)}
          >
            <Pencil aria-hidden="true" />
          </InlineRowActionButton>
          <InlineRowActionButton
            label={`Supprimer la valorisation de ${snapshot.positionLabel}`}
            variant="destructive"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 aria-hidden="true" />
          </InlineRowActionButton>
        </InlineRowActionGroup>
      )}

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
