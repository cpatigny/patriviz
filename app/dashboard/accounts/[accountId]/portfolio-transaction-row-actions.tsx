'use client';

/**
 * @fileoverview Compact row actions for one existing account transaction.
 */

import { useState } from 'react';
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

type PortfolioTransactionRowActionsProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  positions: PortfolioPositionSummary[];
  transaction: PortfolioTransactionSummary;
};

/**
 * Compact actions menu for one transaction row.
 */
export function PortfolioTransactionRowActions({
  accountId,
  accountKind,
  positions,
  transaction,
}: PortfolioTransactionRowActionsProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const transactionLabel =
    PORTFOLIO_TRANSACTION_KIND_LABELS[transaction.kind].toLowerCase();

  return (
    <>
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

      <EditPortfolioTransactionDialog
        accountId={accountId}
        accountKind={accountKind}
        hideTrigger
        onOpenChange={setEditOpen}
        open={editOpen}
        positions={positions}
        transaction={transaction}
      />
      <DeletePortfolioTransactionButton
        accountId={accountId}
        hideTrigger
        onOpenChange={setDeleteOpen}
        open={deleteOpen}
        transactionId={transaction.id}
        transactionLabel={transactionLabel}
      />
    </>
  );
}
