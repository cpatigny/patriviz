'use client';

/**
 * @fileoverview Compact row actions for one existing manual valuation
 * snapshot.
 */

import { Ellipsis, Pencil, Trash2 } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { PortfolioValuationSnapshotSummary } from '@/lib/types/portfolio';

import { DeletePortfolioValuationButton } from './delete-portfolio-valuation-button';
import { EditPortfolioValuationDialog } from './edit-portfolio-valuation-dialog';
import { useEditDeleteRowActionDisclosures } from './use-row-action-disclosures';

type PortfolioValuationRowActionsProps = {
  accountId: string;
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
        <DropdownMenu>
          <DropdownMenuTrigger
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-muted hover:text-white"
            aria-label={`Ouvrir les actions pour ${snapshot.positionLabel}`}
          >
            <Ellipsis aria-hidden="true" className="h-4 w-4" />
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="min-w-40">
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <Pencil aria-hidden="true" className="h-4 w-4" />
              <span>Modifier</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
              <span>Supprimer</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-muted text-zinc-200 transition-colors hover:bg-muted/80 hover:text-white"
            aria-label={`Modifier la valorisation de ${snapshot.positionLabel}`}
            onClick={() => setEditOpen(true)}
          >
            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#391517] text-[#ff7f7f] transition-colors hover:bg-[#4a191c] hover:text-[#ff9b9b]"
            aria-label={`Supprimer la valorisation de ${snapshot.positionLabel}`}
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <EditPortfolioValuationDialog
        accountId={accountId}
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
