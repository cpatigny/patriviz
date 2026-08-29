'use client';

/** @fileoverview Compact timeline actions for one corporate action. */

import { EditDeleteRowActions } from '@/components/ui/edit-delete-row-actions';
import { PORTFOLIO_CORPORATE_ACTION_KIND_LABELS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioCorporateActionSummary,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';

import { AddPortfolioCorporateActionDialog } from './add-portfolio-corporate-action-dialog';
import { DeletePortfolioCorporateActionButton } from './delete-portfolio-corporate-action-button';
import { useEditDeleteRowActionDisclosures } from '../_hooks/use-row-action-disclosures';

/** Renders the same edit/delete action menu used by other operation rows. */
export function PortfolioCorporateActionRowActions({
  accountId,
  accountKind,
  action,
  layout = 'menu',
  positions,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  action: PortfolioCorporateActionSummary;
  layout?: 'inline' | 'menu';
  positions: PortfolioPositionHoldingSummary[];
}) {
  const { deleteOpen, editOpen, setDeleteOpen, setEditOpen } =
    useEditDeleteRowActionDisclosures();
  const actionLabel =
    PORTFOLIO_CORPORATE_ACTION_KIND_LABELS[action.kind].toLowerCase();

  return (
    <>
      <EditDeleteRowActions
        deleteLabel={`Supprimer ${actionLabel}`}
        editLabel={`Modifier ${actionLabel}`}
        layout={layout}
        menuLabel={`Ouvrir les actions pour ${actionLabel}`}
        onDelete={() => setDeleteOpen(true)}
        onEdit={() => setEditOpen(true)}
      />
      <AddPortfolioCorporateActionDialog
        accountId={accountId}
        accountKind={accountKind}
        action={action}
        hideTrigger
        onOpenChange={setEditOpen}
        open={editOpen}
        positions={positions}
        transactionLimitReached={false}
      />
      <DeletePortfolioCorporateActionButton
        accountId={accountId}
        actionId={action.id}
        actionLabel={actionLabel}
        onOpenChange={setDeleteOpen}
        open={deleteOpen}
      />
    </>
  );
}
