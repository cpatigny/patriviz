'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';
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
import { cn } from '@/lib/utils';

import { AddPortfolioValuationForm } from './add-portfolio-valuation-form';
import { preserveAccountDetailTabBeforeRefresh } from './account-detail-tab-persistence';
import { getTodayDateInputValue } from './portfolio-date-field';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';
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
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const disabled = positions.length === 0;

  return (
    <Dialog open={open} onOpenChange={setOpen} disablePointerDismissal>
      <DialogTrigger
        className={cn(
          buttonVariants({ size: 'lg' }),
          'h-11 rounded-xl bg-white text-zinc-950 hover:bg-[#e3e7ec] focus-visible:ring-white/20',
          disabled &&
            'pointer-events-none opacity-50 hover:bg-white hover:text-zinc-950',
        )}
        aria-disabled={disabled}
      >
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span>Ajouter des valorisations</span>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <CardLabel>Valorisations</CardLabel>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Ajouter des valorisations
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-muted-foreground">
            Enregistrez plusieurs valeurs de positions à une même date pour
            reconstituer l’évolution du compte dans le temps.
          </DialogDescription>
        </DialogHeader>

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

              setOpen(false);
              preserveAccountDetailTabBeforeRefresh();
              router.refresh();
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
