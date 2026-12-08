'use client';

import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
  SecondaryDialogTrigger,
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
import {
  createPortfolioValuationSnapshotAction,
  loadPreviousPortfolioValuationsAction,
} from '../_actions/valuation-actions';
import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';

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
  initialValuesByPositionId?: Record<string, string> | undefined;
  isAccountOnboarding?: boolean;
  label?: string | undefined;
  onValuationsCreated?:
    | ((
        snapshots: NonNullable<PortfolioValuationFormState['snapshots']>,
      ) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  title?: string | undefined;
  triggerClassName?: string | undefined;
  triggerLabel?: string | undefined;
  triggerVariant?: 'primary' | 'secondary' | 'warning' | undefined;
  valuationLimitReached?: boolean;
};

export function AddPortfolioValuationDialog({
  accountId,
  accountKind,
  accountOpenedAt,
  currentPlan = BILLING_PLANS.free,
  description,
  initialValuedAt,
  initialValuesByPositionId,
  isAccountOnboarding = false,
  label = 'Valorisations',
  onValuationsCreated,
  positions,
  title = 'Ajouter des valorisations',
  triggerClassName,
  triggerLabel = 'Ajouter des valorisations',
  triggerVariant = 'primary',
  valuationLimitReached = false,
}: AddPortfolioValuationDialogProps) {
  const {
    closeAndRefresh,
    dialogOpen: open,
    setDialogOpen: setOpen,
  } = useAccountDetailMutationDialog();
  const disabled = positions.length === 0;
  const formKey = createValuationFormKey({
    accountId,
    initialValuedAt,
    initialValuesByPositionId,
    open,
    positions,
  });
  const triggerContent = (
    <>
      <Plus aria-hidden="true" className="h-4 w-4" />
      <span>{triggerLabel}</span>
    </>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      disablePointerDismissal={!valuationLimitReached}
    >
      <AddPortfolioValuationDialogTrigger
        disabled={disabled}
        triggerClassName={triggerClassName}
        triggerVariant={triggerVariant}
      >
        {triggerContent}
      </AddPortfolioValuationDialogTrigger>

      <DialogContent>
        {valuationLimitReached ? (
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="valuations"
          />
        ) : (
          <>
            <DialogFormHeader
              label={label}
              title={title}
              description={
                description ??
                "Enregistrez plusieurs valeurs de supports à une même date pour reconstituer l'évolution du compte dans le temps."
              }
            />

            <div className="mt-6">
              <AddPortfolioValuationForm
                key={formKey}
                action={createPortfolioValuationSnapshotAction}
                accountKind={accountKind}
                accountOpenedAt={accountOpenedAt}
                currentPlan={currentPlan}
                isAccountOnboarding={isAccountOnboarding}
                initialValues={{
                  accountId,
                  valuesByPositionId: initialValuesByPositionId,
                  valuedAt: initialValuedAt ?? getTodayDateInputValue(),
                }}
                positions={positions}
                loadPreviousValuations={
                  open ? loadPreviousPortfolioValuationsAction : undefined
                }
                onCancel={() => setOpen(false)}
                onSuccess={(state, timing) => {
                  timing.markCloseRequested();
                  closeAndRefresh(
                    () => {
                      timing.markOptimisticStart();

                      if (state.snapshots) {
                        onValuationsCreated?.(state.snapshots);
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
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AddPortfolioValuationDialogTrigger({
  children,
  disabled,
  triggerClassName,
  triggerVariant,
}: {
  children: ReactNode;
  disabled: boolean;
  triggerClassName: string | undefined;
  triggerVariant: NonNullable<
    AddPortfolioValuationDialogProps['triggerVariant']
  >;
}) {
  if (triggerVariant === 'primary') {
    return (
      <PrimaryDialogTrigger
        className={
          disabled
            ? cn(
                'pointer-events-none opacity-50 hover:bg-white hover:text-zinc-950',
                triggerClassName,
              )
            : triggerClassName
        }
        aria-disabled={disabled}
      >
        {children}
      </PrimaryDialogTrigger>
    );
  }

  if (triggerVariant === 'secondary') {
    return (
      <SecondaryDialogTrigger
        className={cn(
          disabled ? 'pointer-events-none opacity-50' : undefined,
          triggerClassName,
        )}
        aria-disabled={disabled}
      >
        {children}
      </SecondaryDialogTrigger>
    );
  }

  return (
    <DialogTrigger
      className={cn(
        getWarningValuationTriggerClassName(),
        disabled && 'pointer-events-none opacity-50',
        triggerClassName,
      )}
      aria-disabled={disabled}
    >
      {children}
    </DialogTrigger>
  );
}

function createValuationFormKey({
  accountId,
  initialValuedAt,
  initialValuesByPositionId,
  open,
  positions,
}: {
  accountId: string;
  initialValuedAt: string | undefined;
  initialValuesByPositionId: Record<string, string> | undefined;
  open: boolean;
  positions: PortfolioPositionHoldingSummary[];
}) {
  return [
    open ? 'open' : 'closed',
    accountId,
    initialValuedAt ?? 'today',
    initialValuesByPositionId
      ? positions
          .map((position) => initialValuesByPositionId[position.id] ?? '')
          .join(':')
      : '',
    positions.map((position) => position.id).join(':'),
  ].join(':');
}

function getWarningValuationTriggerClassName() {
  return cn(
    buttonVariants({ variant: 'ghost', size: 'sm' }),
    'rounded-lg border border-app-warning-border bg-app-warning-surface px-3.5 py-[0.4375rem] text-app-warning-text hover:bg-app-warning-surface-hover hover:text-app-warning-text-hover focus-visible:ring-app-warning-text/25',
  );
}
