'use client';

/**
 * @fileoverview Compact row actions for one tracked position, including
 * transaction shortcuts that prefill the shared transaction dialog.
 */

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

import { AddPortfolioTransactionDialog } from './add-portfolio-transaction-dialog';
import { ArchivePortfolioPositionButton } from './archive-portfolio-position-button';
import { DeletePortfolioPositionButton } from './delete-portfolio-position-button';
import { EditPortfolioPositionDialog } from './edit-portfolio-position-dialog';
import { usePositionRowActionDisclosures } from '../_hooks/use-row-action-disclosures';

type PortfolioPositionRowActionsProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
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
};

/**
 * Compact actions menu for one tracked position row.
 */
export function PortfolioPositionRowActions({
  accountId,
  accountKind,
  layout = 'menu',
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  position,
  positions,
  showManagementActions = true,
  showTransactionShortcuts = true,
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

  return (
    <>
      <div className="flex items-center gap-1.5">
        {showTransactionShortcuts ? (
          <PortfolioPositionTransactionShortcuts
            onTransactionShortcutKindChange={setTransactionShortcutKind}
            positionLabel={position.label}
          />
        ) : null}
        {showManagementActions ? (
          <PortfolioPositionManagementActions
            layout={layout}
            onArchiveOpen={() => setArchiveOpen(true)}
            onDeleteOpen={() => setDeleteOpen(true)}
            onEditOpen={() => setEditOpen(true)}
            positionLabel={position.label}
          />
        ) : null}
      </div>

      <PortfolioPositionActionDialogs
        accountId={accountId}
        accountKind={accountKind}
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
      />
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

function PortfolioPositionActionDialogs({
  accountId,
  accountKind,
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
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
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
}) {
  return (
    <>
      <AddPortfolioTransactionDialog
        accountId={accountId}
        accountKind={accountKind}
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
