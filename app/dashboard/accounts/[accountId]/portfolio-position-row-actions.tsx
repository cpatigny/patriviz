'use client';

/**
 * @fileoverview Compact row actions for one tracked position, including
 * transaction shortcuts that prefill the shared transaction dialog.
 */

import { type ReactNode, useState } from 'react';

import { Archive, Ellipsis, Minus, Pencil, Plus, Trash2 } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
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
import { usePositionRowActionDisclosures } from './use-row-action-disclosures';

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
  positions: PortfolioPositionSummary[];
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
            <PositionTransactionShortcutButton
              actionLabel="Acheter"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-300 transition-colors hover:bg-emerald-500/18 hover:text-emerald-200"
              icon={<Plus aria-hidden="true" className="h-3.5 w-3.5" />}
              positionLabel={position.label}
              onClick={() =>
                setTransactionShortcutKind(PORTFOLIO_TRANSACTION_KINDS.buy)
              }
            />
            <PositionTransactionShortcutButton
              actionLabel="Vendre"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-red-500/10 text-red-300 transition-colors hover:bg-red-500/18 hover:text-red-200"
              icon={<Minus aria-hidden="true" className="h-3.5 w-3.5" />}
              positionLabel={position.label}
              onClick={() =>
                setTransactionShortcutKind(PORTFOLIO_TRANSACTION_KINDS.sell)
              }
            />
          </>
        ) : null}
        {showManagementActions ? (
          layout === 'menu' ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-muted hover:text-white"
                aria-label={`Ouvrir les actions pour ${position.label}`}
              >
                <Ellipsis aria-hidden="true" className="h-4 w-4" />
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="min-w-40">
                <DropdownMenuItem onClick={() => setEditOpen(true)}>
                  <Pencil aria-hidden="true" className="h-4 w-4" />
                  <span>Modifier</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setArchiveOpen(true)}>
                  <Archive aria-hidden="true" className="h-4 w-4" />
                  <span>Archiver</span>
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
                aria-label={`Modifier ${position.label}`}
                onClick={() => setEditOpen(true)}
              >
                <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#391517] text-[#ff7f7f] transition-colors hover:bg-[#4a191c] hover:text-[#ff9b9b]"
                aria-label={`Supprimer ${position.label}`}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-muted text-zinc-200 transition-colors hover:bg-muted/80 hover:text-white"
                aria-label={`Archiver ${position.label}`}
                onClick={() => setArchiveOpen(true)}
              >
                <Archive aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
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

function PositionTransactionShortcutButton({
  actionLabel,
  className,
  icon,
  onClick,
  positionLabel,
}: {
  actionLabel: string;
  className: string;
  icon: ReactNode;
  onClick: () => void;
  positionLabel: string;
}) {
  const tooltipLabel = `${actionLabel} ${positionLabel}`;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            className={className}
            aria-label={tooltipLabel}
            onClick={onClick}
          >
            {icon}
          </button>
        }
      />
      <TooltipContent>{tooltipLabel}</TooltipContent>
    </Tooltip>
  );
}
