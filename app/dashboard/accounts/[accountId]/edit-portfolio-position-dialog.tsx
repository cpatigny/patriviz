'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { Pencil } from 'lucide-react';

import { CardLabel } from '@/components/ui/card-label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

import { AddPortfolioPositionForm } from './add-portfolio-position-form';
import {
  updatePortfolioPositionAction,
  type PortfolioPositionFormState,
} from './actions';

type EditPortfolioPositionDialogProps = {
  accountId: string;
  hideTrigger?: boolean;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  onPositionUpdated?:
    | ((position: NonNullable<PortfolioPositionFormState['position']>) => void)
    | undefined;
  position: PortfolioPositionSummary;
};

/**
 * Dialog used to edit one existing manual position.
 */
export function EditPortfolioPositionDialog({
  accountId,
  hideTrigger = false,
  onOpenChange,
  onPositionUpdated,
  open,
  position,
}: EditPortfolioPositionDialogProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = open !== undefined && onOpenChange !== undefined;
  const dialogOpen = controlled ? open : internalOpen;
  const setDialogOpen = controlled ? onOpenChange : setInternalOpen;

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      {!hideTrigger ? (
        <DialogTrigger
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-muted hover:text-white"
          aria-label={`Modifier ${position.label}`}
        >
          <Pencil aria-hidden="true" className="h-4 w-4" />
        </DialogTrigger>
      ) : null}

      <DialogContent>
        <DialogHeader>
          <CardLabel>Édition</CardLabel>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Modifier la position
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-muted-foreground">
            Mettez à jour les informations de cette ligne manuelle.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6">
          <AddPortfolioPositionForm
            action={updatePortfolioPositionAction}
            initialValues={{
              accountId,
              assetType: position.assetType,
              isin: position.isin ?? '',
              label: position.label,
              positionId: position.id,
              symbol: position.symbol ?? '',
            }}
            onCancel={() => setDialogOpen(false)}
            onSuccess={(state) => {
              if (state.position) {
                onPositionUpdated?.(state.position);
              }

              setDialogOpen(false);
              router.refresh();
            }}
            pendingLabel="Enregistrement..."
            submitLabel="Enregistrer"
            successMode="close"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
