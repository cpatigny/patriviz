'use client';

import { Plus } from 'lucide-react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
} from '@/components/ui/dialog-form';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

import { AddPortfolioValuationForm } from './add-portfolio-valuation-form';
import { getTodayDateInputValue } from './portfolio-date-field';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';
import { useAccountDetailMutationDialog } from './use-account-detail-mutation-dialog';
import { createPortfolioValuationSnapshotAction } from './valuation-actions';

/**
 * Client-side dialog trigger and container for the valuation snapshot form.
 */
export function AddPortfolioValuationDialog({
  accountId,
  onValuationsCreated,
  positions,
}: {
  accountId: string;
  onValuationsCreated?:
    | ((
        snapshots: NonNullable<PortfolioValuationFormState['snapshots']>,
      ) => void)
    | undefined;
  positions: PortfolioPositionSummary[];
}) {
  const {
    closeAndRefresh,
    dialogOpen: open,
    setDialogOpen: setOpen,
  } = useAccountDetailMutationDialog();
  const disabled = positions.length === 0;

  return (
    <Dialog open={open} onOpenChange={setOpen} disablePointerDismissal>
      <PrimaryDialogTrigger
        className={
          disabled
            ? 'pointer-events-none opacity-50 hover:bg-white hover:text-zinc-950'
            : undefined
        }
        aria-disabled={disabled}
      >
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span>Ajouter des valorisations</span>
      </PrimaryDialogTrigger>

      <DialogContent>
        <DialogFormHeader
          label="Valorisations"
          title="Ajouter des valorisations"
          description="Enregistrez plusieurs valeurs de positions à une même date pour reconstituer l’évolution du compte dans le temps."
        />

        <div className="mt-6">
          <AddPortfolioValuationForm
            action={createPortfolioValuationSnapshotAction}
            initialValues={{
              accountId,
              valuedAt: getTodayDateInputValue(),
            }}
            positions={positions}
            onCancel={() => setOpen(false)}
            onSuccess={(state) => {
              if (state.snapshots) {
                onValuationsCreated?.(state.snapshots);
              }

              closeAndRefresh();
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
