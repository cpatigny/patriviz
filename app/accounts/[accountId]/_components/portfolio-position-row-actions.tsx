'use client';

/**
 * @fileoverview Compact row actions for one tracked position, including
 * transaction shortcuts that prefill the shared transaction dialog.
 */

import dynamic from 'next/dynamic';
import { useState } from 'react';

import { Archive, Minus, Pencil, Plus, Trash2 } from 'lucide-react';

import {
  InlineRowActionButton,
  InlineRowActionGroup,
  RowActionsMenu,
  RowActionsMenuItem,
} from '@/components/ui/row-actions';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';

import { usePositionRowActionDisclosures } from '../_hooks/use-row-action-disclosures';

const DeferredPortfolioPositionActionDialogs = dynamic(() =>
  import('./portfolio-position-action-dialogs').then(
    (module) => module.PortfolioPositionActionDialogs,
  ),
);

type PortfolioPositionRowActionsProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  layout?: 'inline' | 'menu';
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  position: PortfolioPositionHoldingSummary;
  positions: PortfolioPositionHoldingSummary[];
  showManagementActions?: boolean;
  showTransactionShortcuts?: boolean;
  transactionLimitReached?: boolean;
};

/**
 * Compact actions menu for one tracked position row.
 */
export function PortfolioPositionRowActions({
  accountId,
  accountKind,
  accountOpenedAt,
  layout = 'menu',
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  position,
  positions,
  showManagementActions = true,
  showTransactionShortcuts = true,
  transactionLimitReached = false,
}: PortfolioPositionRowActionsProps) {
  const {
    archiveOpen,
    deleteOpen,
    editOpen,
    setArchiveOpen,
    setDeleteOpen,
    setEditOpen,
  } = usePositionRowActionDisclosures();
  const [transactionShortcutKind, setTransactionShortcutKind] =
    useState<PortfolioTransactionKind | null>(null);
  const [dialogsActivated, setDialogsActivated] = useState(false);

  function activateDialogs() {
    setDialogsActivated(true);
  }

  function openArchiveDialog() {
    activateDialogs();
    setArchiveOpen(true);
  }

  function openDeleteDialog() {
    activateDialogs();
    setDeleteOpen(true);
  }

  function openEditDialog() {
    activateDialogs();
    setEditOpen(true);
  }

  function openTransactionShortcut(transactionKind: PortfolioTransactionKind) {
    activateDialogs();
    setTransactionShortcutKind(transactionKind);
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        {showTransactionShortcuts ? (
          <PortfolioPositionTransactionShortcuts
            onTransactionShortcutKindChange={openTransactionShortcut}
            positionLabel={position.label}
          />
        ) : null}
        {showManagementActions ? (
          <PortfolioPositionManagementActions
            layout={layout}
            onArchiveOpen={openArchiveDialog}
            onDeleteOpen={openDeleteDialog}
            onEditOpen={openEditDialog}
            positionLabel={position.label}
          />
        ) : null}
      </div>

      {dialogsActivated ? (
        <DeferredPortfolioPositionActionDialogs
          accountId={accountId}
          accountKind={accountKind}
          accountOpenedAt={accountOpenedAt}
          archiveOpen={archiveOpen}
          deleteOpen={deleteOpen}
          editOpen={editOpen}
          onArchiveOpenChange={setArchiveOpen}
          onDeleteOpenChange={setDeleteOpen}
          onEditOpenChange={setEditOpen}
          onPositionUpdated={onPositionUpdated}
          onPositionDeleted={onPositionDeleted}
          onTransactionCreated={onTransactionCreated}
          onTransactionShortcutKindChange={setTransactionShortcutKind}
          position={position}
          positions={positions}
          transactionShortcutKind={transactionShortcutKind}
          transactionLimitReached={transactionLimitReached}
        />
      ) : null}
    </>
  );
}

function PortfolioPositionTransactionShortcuts({
  onTransactionShortcutKindChange,
  positionLabel,
}: {
  onTransactionShortcutKindChange: (
    transactionKind: PortfolioTransactionKind,
  ) => void;
  positionLabel: string;
}) {
  return (
    <>
      <InlineRowActionButton
        label={`Acheter ${positionLabel}`}
        tooltip
        variant="positive"
        onClick={() =>
          onTransactionShortcutKindChange(PORTFOLIO_TRANSACTION_KINDS.buy)
        }
      >
        <Plus aria-hidden="true" />
      </InlineRowActionButton>
      <InlineRowActionButton
        label={`Vendre ${positionLabel}`}
        tooltip
        variant="negative"
        onClick={() =>
          onTransactionShortcutKindChange(PORTFOLIO_TRANSACTION_KINDS.sell)
        }
      >
        <Minus aria-hidden="true" />
      </InlineRowActionButton>
    </>
  );
}

function PortfolioPositionManagementActions({
  layout,
  onArchiveOpen,
  onDeleteOpen,
  onEditOpen,
  positionLabel,
}: {
  layout: NonNullable<PortfolioPositionRowActionsProps['layout']>;
  onArchiveOpen: () => void;
  onDeleteOpen: () => void;
  onEditOpen: () => void;
  positionLabel: string;
}) {
  if (layout === 'menu') {
    return (
      <RowActionsMenu label={`Ouvrir les actions pour ${positionLabel}`}>
        <RowActionsMenuItem
          icon={<Pencil aria-hidden="true" />}
          onClick={onEditOpen}
        >
          Modifier
        </RowActionsMenuItem>
        <RowActionsMenuItem
          icon={<Archive aria-hidden="true" />}
          onClick={onArchiveOpen}
        >
          Archiver
        </RowActionsMenuItem>
        <RowActionsMenuItem
          icon={<Trash2 aria-hidden="true" />}
          variant="destructive"
          onClick={onDeleteOpen}
        >
          Supprimer
        </RowActionsMenuItem>
      </RowActionsMenu>
    );
  }

  return (
    <InlineRowActionGroup>
      <InlineRowActionButton
        label={`Modifier ${positionLabel}`}
        onClick={onEditOpen}
      >
        <Pencil aria-hidden="true" />
      </InlineRowActionButton>
      <InlineRowActionButton
        label={`Supprimer ${positionLabel}`}
        variant="destructive"
        onClick={onDeleteOpen}
      >
        <Trash2 aria-hidden="true" />
      </InlineRowActionButton>
      <InlineRowActionButton
        label={`Archiver ${positionLabel}`}
        onClick={onArchiveOpen}
      >
        <Archive aria-hidden="true" />
      </InlineRowActionButton>
    </InlineRowActionGroup>
  );
}
