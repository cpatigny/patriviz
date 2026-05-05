'use client';

/**
 * @fileoverview Compact row actions for one existing account transaction.
 */

import { Ellipsis, Pencil, Trash2 } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PORTFOLIO_TRANSACTION_KIND_LABELS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import { DeletePortfolioTransactionButton } from './delete-portfolio-transaction-button';
import { EditPortfolioTransactionDialog } from './edit-portfolio-transaction-dialog';
import { useEditDeleteRowActionDisclosures } from './use-row-action-disclosures';

type PortfolioTransactionRowActionsProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  layout?: 'inline' | 'menu';
  onTransactionDeleted?: ((transactionId: string) => void) | undefined;
  onTransactionUpdated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positions: PortfolioPositionSummary[];
  transaction: PortfolioTransactionSummary;
};

/**
 * Compact actions menu for one transaction row.
 */
export function PortfolioTransactionRowActions({
  accountId,
  accountKind,
  layout = 'menu',
  onTransactionDeleted,
  onTransactionUpdated,
  positions,
  transaction,
}: PortfolioTransactionRowActionsProps) {
  const { deleteOpen, editOpen, setDeleteOpen, setEditOpen } =
    useEditDeleteRowActionDisclosures();
  const transactionLabel =
    PORTFOLIO_TRANSACTION_KIND_LABELS[transaction.kind].toLowerCase();

  return (
    <>
      {layout === 'menu' ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-muted hover:text-white"
            aria-label={`Ouvrir les actions pour ${transactionLabel}`}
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
            aria-label={`Modifier ${transactionLabel}`}
            onClick={() => setEditOpen(true)}
          >
            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#391517] text-[#ff7f7f] transition-colors hover:bg-[#4a191c] hover:text-[#ff9b9b]"
            aria-label={`Supprimer ${transactionLabel}`}
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <EditPortfolioTransactionDialog
        accountId={accountId}
        accountKind={accountKind}
        hideTrigger
        onOpenChange={setEditOpen}
        open={editOpen}
        onTransactionUpdated={onTransactionUpdated}
        positions={positions}
        transaction={transaction}
      />
      <DeletePortfolioTransactionButton
        accountId={accountId}
        hideTrigger
        onOpenChange={setDeleteOpen}
        open={deleteOpen}
        onTransactionDeleted={onTransactionDeleted}
        transactionId={transaction.id}
        transactionLabel={transactionLabel}
      />
    </>
  );
}
