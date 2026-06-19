'use client';

/**
 * @fileoverview Dialog bodies for position row actions, loaded only after a
 * row action asks for one of the workflows.
 */

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import { AddPortfolioTransactionDialog } from './add-portfolio-transaction-dialog';
import { ArchivePortfolioPositionButton } from './archive-portfolio-position-button';
import { DeletePortfolioPositionButton } from './delete-portfolio-position-button';
import { EditPortfolioPositionDialog } from './edit-portfolio-position-dialog';

type PortfolioPositionActionDialogsProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  archiveOpen: boolean;
  deleteOpen: boolean;
  editOpen: boolean;
  onArchiveOpenChange: (open: boolean) => void;
  onDeleteOpenChange: (open: boolean) => void;
  onEditOpenChange: (open: boolean) => void;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  onTransactionShortcutKindChange: (
    transactionKind: PortfolioTransactionKind | null,
  ) => void;
  position: PortfolioPositionHoldingSummary;
  positions: PortfolioPositionHoldingSummary[];
  transactionShortcutKind: PortfolioTransactionKind | null;
  transactionLimitReached?: boolean;
};

/**
 * Renders controlled dialog bodies for one position row action group.
 *
 * @param props Row action disclosure state and position context.
 * @returns Dialog bodies controlled by the row action triggers.
 */
export function PortfolioPositionActionDialogs({
  accountId,
  accountKind,
  accountOpenedAt,
  archiveOpen,
  deleteOpen,
  editOpen,
  onArchiveOpenChange,
  onDeleteOpenChange,
  onEditOpenChange,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  onTransactionShortcutKindChange,
  position,
  positions,
  transactionShortcutKind,
  transactionLimitReached = false,
}: PortfolioPositionActionDialogsProps) {
  return (
    <>
      <AddPortfolioTransactionDialog
        accountId={accountId}
        accountKind={accountKind}
        accountOpenedAt={accountOpenedAt}
        hideTrigger
        initialKind={transactionShortcutKind ?? PORTFOLIO_TRANSACTION_KINDS.buy}
        initialPositionId={position.id}
        onOpenChange={(open) => {
          if (!open) {
            onTransactionShortcutKindChange(null);
          }
        }}
        onTransactionCreated={onTransactionCreated}
        open={transactionShortcutKind !== null}
        positions={positions}
        transactionLimitReached={transactionLimitReached}
      />

      <EditPortfolioPositionDialog
        accountId={accountId}
        accountKind={accountKind}
        hideTrigger
        onOpenChange={onEditOpenChange}
        onPositionUpdated={onPositionUpdated}
        open={editOpen}
        position={position}
      />
      <ArchivePortfolioPositionButton
        accountId={accountId}
        hideTrigger
        onOpenChange={onArchiveOpenChange}
        onPositionUpdated={onPositionUpdated}
        open={archiveOpen}
        positionId={position.id}
        positionLabel={position.label}
      />
      <DeletePortfolioPositionButton
        accountId={accountId}
        hasLinkedHistory={position.hasLinkedHistory}
        hideTrigger
        onOpenChange={onDeleteOpenChange}
        onPositionDeleted={onPositionDeleted}
        open={deleteOpen}
        positionId={position.id}
        positionLabel={position.label}
      />
    </>
  );
}
