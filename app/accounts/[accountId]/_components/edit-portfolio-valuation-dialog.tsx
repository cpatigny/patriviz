'use client';

/**
 * @fileoverview Dialog used to edit one existing manual valuation snapshot.
 */

import { format } from 'date-fns';
import { Pencil } from 'lucide-react';

import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { DialogFormHeader } from '@/components/ui/dialog-form';
import type {
  PortfolioAccountKind,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { EditPortfolioValuationForm } from './edit-portfolio-valuation-form';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';
import { useAccountDetailMutationDialog } from '../_hooks/use-account-detail-mutation-dialog';
import { updatePortfolioValuationSnapshotAction } from '../_actions/valuation-actions';

type EditPortfolioValuationDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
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
  accountKind,
  accountOpenedAt,
  hideTrigger = false,
  onOpenChange,
  onValuationUpdated,
  open,
  snapshot,
}: EditPortfolioValuationDialogProps) {
  const { closeAndRefresh, dialogOpen, setDialogOpen } =
    useAccountDetailMutationDialog({
      onOpenChange,
      open,
    });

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
        <DialogFormHeader
          label="Édition"
          title="Modifier la valorisation"
          description={
            <>
              Ajustez la date ou la valeur enregistrée pour{' '}
              {snapshot.positionLabel}.
            </>
          }
        />

        <div className="mt-6">
          <EditPortfolioValuationForm
            action={updatePortfolioValuationSnapshotAction}
            initialValues={{
              accountId,
              accountKind,
              accountOpenedAt,
              positionAssetType: snapshot.positionAssetType,
              snapshotId: snapshot.id,
              value: snapshot.value,
              valuedAt: format(snapshot.valuedAt, 'yyyy-MM-dd'),
            }}
            onCancel={() => setDialogOpen(false)}
            onSuccess={(state, timing) => {
              timing.markCloseRequested();
              closeAndRefresh(
                () => {
                  timing.markOptimisticStart();

                  if (state.snapshot) {
                    onValuationUpdated?.(
                      state.snapshot,
                      state.deletedSnapshotIds ?? [],
                    );
                  }

                  timing.markOptimisticEnd();
                },
                {
                  beforeRefresh: timing.markRefreshStarted,
                },
              );
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
