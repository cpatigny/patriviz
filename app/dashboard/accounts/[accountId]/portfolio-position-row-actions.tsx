'use client';

import { useState } from 'react';

import { Ellipsis, Pencil, Trash2 } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

import { DeletePortfolioPositionButton } from './delete-portfolio-position-button';
import { EditPortfolioPositionDialog } from './edit-portfolio-position-dialog';

type PortfolioPositionRowActionsProps = {
  accountId: string;
  position: PortfolioPositionSummary;
};

/**
 * Compact actions menu for one manual position row.
 */
export function PortfolioPositionRowActions({
  accountId,
  position,
}: PortfolioPositionRowActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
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
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
            <span>Supprimer</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditPortfolioPositionDialog
        accountId={accountId}
        hideTrigger
        onOpenChange={setEditOpen}
        open={editOpen}
        position={position}
      />
      <DeletePortfolioPositionButton
        accountId={accountId}
        hideTrigger
        onOpenChange={setDeleteOpen}
        open={deleteOpen}
        positionId={position.id}
        positionLabel={position.label}
      />
    </>
  );
}
