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
          <>
            <InlineRowActionButton
              label={`Acheter ${position.label}`}
              tooltip
              variant="positive"
              onClick={() =>
                setTransactionShortcutKind(PORTFOLIO_TRANSACTION_KINDS.buy)
              }
            >
              <Plus aria-hidden="true" />
            </InlineRowActionButton>
            <InlineRowActionButton
              label={`Vendre ${position.label}`}
              tooltip
              variant="negative"
              onClick={() =>
                setTransactionShortcutKind(PORTFOLIO_TRANSACTION_KINDS.sell)
              }
            >
              <Minus aria-hidden="true" />
            </InlineRowActionButton>
          </>
        ) : null}
        {showManagementActions ? (
          layout === 'menu' ? (
            <RowActionsMenu label={`Ouvrir les actions pour ${position.label}`}>
              <RowActionsMenuItem
                icon={<Pencil aria-hidden="true" />}
                onClick={() => setEditOpen(true)}
              >
                Modifier
              </RowActionsMenuItem>
              <RowActionsMenuItem
                icon={<Archive aria-hidden="true" />}
                onClick={() => setArchiveOpen(true)}
              >
                Archiver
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
                label={`Modifier ${position.label}`}
                onClick={() => setEditOpen(true)}
              >
                <Pencil aria-hidden="true" />
              </InlineRowActionButton>
              <InlineRowActionButton
                label={`Supprimer ${position.label}`}
                variant="destructive"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 aria-hidden="true" />
              </InlineRowActionButton>
              <InlineRowActionButton
                label={`Archiver ${position.label}`}
                onClick={() => setArchiveOpen(true)}
              >
                <Archive aria-hidden="true" />
              </InlineRowActionButton>
            </InlineRowActionGroup>
          )
        ) : null}
      </div>

      <AddPortfolioTransactionDialog
        accountId={accountId}
        accountKind={accountKind}
        hideTrigger
        initialKind={transactionShortcutKind ?? PORTFOLIO_TRANSACTION_KINDS.buy}
        initialPositionId={position.id}
        onOpenChange={(open) => {
          if (!open) {
            setTransactionShortcutKind(null);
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
        onOpenChange={setEditOpen}
        onPositionUpdated={onPositionUpdated}
        open={editOpen}
        position={position}
      />
      <ArchivePortfolioPositionButton
        accountId={accountId}
        hideTrigger
        onOpenChange={setArchiveOpen}
        onPositionUpdated={onPositionUpdated}
        open={archiveOpen}
        positionId={position.id}
        positionLabel={position.label}
      />
      <DeletePortfolioPositionButton
        accountId={accountId}
        hasLinkedHistory={position.hasLinkedHistory}
        hideTrigger
        onOpenChange={setDeleteOpen}
        onPositionDeleted={onPositionDeleted}
        open={deleteOpen}
        positionId={position.id}
        positionLabel={position.label}
      />
    </>
  );
}
