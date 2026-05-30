'use client';

import { Plus } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import { AddPortfolioValuationForm } from './add-portfolio-valuation-form';
import { getTodayDateInputValue } from './portfolio-date-field';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';
import { useAccountDetailMutationDialog } from '../_hooks/use-account-detail-mutation-dialog';
import { createPortfolioValuationSnapshotAction } from '../_actions/valuation-actions';

/**
 * Client-side dialog trigger and container for the valuation snapshot form.
 */
export type AddPortfolioValuationDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  currentPlan?: BillingPlan;
  description?: string | undefined;
  initialValuedAt?: string | undefined;
  onValuationsCreated?:
    | ((
        snapshots: NonNullable<PortfolioValuationFormState['snapshots']>,
      ) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  title?: string | undefined;
  triggerLabel?: string | undefined;
  triggerVariant?: 'primary' | 'warning' | undefined;
};

export function AddPortfolioValuationDialog({
  accountId,
  accountKind,
  accountOpenedAt,
  currentPlan = BILLING_PLANS.free,
  description,
  initialValuedAt,
  onValuationsCreated,
  positions,
  title = 'Ajouter des valorisations',
  triggerLabel = 'Ajouter des valorisations',
  triggerVariant = 'primary',
}: AddPortfolioValuationDialogProps) {
  const {
    closeAndRefresh,
    dialogOpen: open,
    setDialogOpen: setOpen,
  } = useAccountDetailMutationDialog();
  const disabled = positions.length === 0;
  const triggerContent = (
    <>
      <Plus aria-hidden="true" className="h-4 w-4" />
      <span>{triggerLabel}</span>
    </>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen} disablePointerDismissal>
      {triggerVariant === 'warning' ? (
        <DialogTrigger
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'sm' }),
            'rounded-lg border border-app-warning-border bg-app-warning-surface px-3.5 py-[0.4375rem] text-app-warning-text hover:bg-app-warning-surface-hover hover:text-app-warning-text-hover focus-visible:ring-app-warning-text/25',
            disabled && 'pointer-events-none opacity-50',
          )}
          aria-disabled={disabled}
        >
          {triggerContent}
        </DialogTrigger>
      ) : (
        <PrimaryDialogTrigger
          className={
            disabled
              ? 'pointer-events-none opacity-50 hover:bg-white hover:text-zinc-950'
              : undefined
          }
          aria-disabled={disabled}
        >
          {triggerContent}
        </PrimaryDialogTrigger>
      )}

      <DialogContent>
        <DialogFormHeader
          label="Valorisations"
          title={title}
          description={
            description ??
            "Enregistrez plusieurs valeurs de positions à une même date pour reconstituer l'évolution du compte dans le temps."
          }
        />

        <div className="mt-6">
          <AddPortfolioValuationForm
            action={createPortfolioValuationSnapshotAction}
            accountKind={accountKind}
            accountOpenedAt={accountOpenedAt}
            currentPlan={currentPlan}
            initialValues={{
              accountId,
              valuedAt: initialValuedAt ?? getTodayDateInputValue(),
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
