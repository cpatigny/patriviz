'use client';

/**
 * @fileoverview Compact row actions for one existing account transaction.
 */

import { EditDeleteRowActions } from '@/components/ui/edit-delete-row-actions';
import { PORTFOLIO_TRANSACTION_KIND_LABELS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import { DeletePortfolioTransactionButton } from './delete-portfolio-transaction-button';
import { EditPortfolioTransactionDialog } from './edit-portfolio-transaction-dialog';
import { useEditDeleteRowActionDisclosures } from '../_hooks/use-row-action-disclosures';

type PortfolioTransactionRowActionsProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  layout?: 'inline' | 'menu';
  onTransactionDeleted?: ((transactionId: string) => void) | undefined;
  onTransactionUpdated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  transaction: PortfolioTransactionSummary;
};

/**
 * Compact actions menu for one transaction row.
 */
export function PortfolioTransactionRowActions({
  accountId,
  accountKind,
  accountOpenedAt,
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
      <EditDeleteRowActions
        deleteLabel={`Supprimer ${transactionLabel}`}
        editLabel={`Modifier ${transactionLabel}`}
        layout={layout}
        menuLabel={`Ouvrir les actions pour ${transactionLabel}`}
        onDelete={() => setDeleteOpen(true)}
        onEdit={() => setEditOpen(true)}
      />

      <EditPortfolioTransactionDialog
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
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
