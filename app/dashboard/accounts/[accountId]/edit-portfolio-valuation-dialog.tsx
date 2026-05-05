'use client';

/**
 * @fileoverview Dialog used to edit one existing manual valuation snapshot.
 */

import { useState } from 'react';
import { format } from 'date-fns';
import { Pencil } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { CardLabel } from '@/components/ui/card-label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { PortfolioValuationSnapshotSummary } from '@/lib/types/portfolio';

import { preserveAccountDetailTabBeforeRefresh } from './account-detail-tab-persistence';
import { EditPortfolioValuationForm } from './edit-portfolio-valuation-form';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';
import { updatePortfolioValuationSnapshotAction } from './valuation-actions';

type EditPortfolioValuationDialogProps = {
  accountId: string;
  hideTrigger?: boolean;
  onOpenChange?: (open: boolean) => void;
  onValuationUpdated?:
    | ((
        snapshot: NonNullable<PortfolioValuationFormState['snapshot']>,
        deletedSnapshotIds: string[],
      ) => void)
    | undefined;
  open?: boolean;
  snapshot: PortfolioValuationSnapshotSummary;
};

/**
 * Dialog used to edit one existing valuation snapshot with the shared
 * single-snapshot form.
 */
export function EditPortfolioValuationDialog({
  accountId,
  hideTrigger = false,
  onOpenChange,
  onValuationUpdated,
  open,
  snapshot,
}: EditPortfolioValuationDialogProps) {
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
          aria-label={`Modifier la valorisation de ${snapshot.positionLabel}`}
        >
          <Pencil aria-hidden="true" className="h-4 w-4" />
        </DialogTrigger>
      ) : null}

      <DialogContent>
        <DialogHeader>
          <CardLabel>Édition</CardLabel>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Modifier la valorisation
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-muted-foreground">
            Ajustez la date ou la valeur enregistrée pour{' '}
            {snapshot.positionLabel}.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6">
          <EditPortfolioValuationForm
            action={updatePortfolioValuationSnapshotAction}
            initialValues={{
              accountId,
              snapshotId: snapshot.id,
              value: snapshot.value,
              valuedAt: format(snapshot.valuedAt, 'yyyy-MM-dd'),
            }}
            onCancel={() => setDialogOpen(false)}
            onSuccess={(state) => {
              if (state.snapshot) {
                onValuationUpdated?.(
                  state.snapshot,
                  state.deletedSnapshotIds ?? [],
                );
              }

              setDialogOpen(false);
              preserveAccountDetailTabBeforeRefresh();
              router.refresh();
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
