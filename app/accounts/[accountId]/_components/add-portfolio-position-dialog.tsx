'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

import { Plus } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  usePersistentDialogState,
} from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { Skeleton } from '@/components/ui/skeleton';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { getDefaultPortfolioPositionAssetTypeForAccountKind } from '@/lib/portfolio/portfolio-position-capabilities';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

import { getAddPortfolioPositionDialogCopy } from './account-detail-copy';
import { type PortfolioPositionFormState } from '../_actions/actions';
import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';

const AddPortfolioPositionForm = dynamic(
  () =>
    import('./add-portfolio-position-form').then(
      (module) => module.AddPortfolioPositionForm,
    ),
  {
    loading: () => <PortfolioPositionFormLoading />,
  },
);

export type AddPortfolioPositionDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  currentPlan?: BillingPlan;
  onPositionCreated?:
    | ((position: NonNullable<PortfolioPositionFormState['position']>) => void)
    | undefined;
  positionLimitReached?: boolean;
  triggerClassName?: string | undefined;
};

/**
 * Client-side dialog trigger and container for the position form.
 */
export function AddPortfolioPositionDialog({
  accountId,
  accountKind,
  currentPlan = BILLING_PLANS.free,
  onPositionCreated,
  positionLimitReached = false,
  triggerClassName,
}: AddPortfolioPositionDialogProps) {
  const { refresh } = useRouter();
  const [formKey, setFormKey] = useState(0);
  const { open, renderContent, setOpen } = usePersistentDialogState();
  const copy = getAddPortfolioPositionDialogCopy(accountKind);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
  }

  function closeAndResetForm() {
    setOpen(false);
    setFormKey((currentKey) => currentKey + 1);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <PrimaryDialogTrigger className={triggerClassName}>
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span>{copy.triggerLabel}</span>
      </PrimaryDialogTrigger>

      <DialogContent>
        {positionLimitReached ? (
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="positions"
          />
        ) : (
          <PortfolioPositionCreateDialogContent
            accountId={accountId}
            accountKind={accountKind}
            copy={copy}
            currentPlan={currentPlan}
            formKey={formKey}
            onPositionCreated={onPositionCreated}
            renderContent={renderContent}
            refresh={refresh}
            resetForm={closeAndResetForm}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PortfolioPositionCreateDialogContent({
  accountId,
  accountKind,
  copy,
  currentPlan,
  formKey,
  onPositionCreated,
  renderContent,
  refresh,
  resetForm,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  copy: ReturnType<typeof getAddPortfolioPositionDialogCopy>;
  currentPlan: BillingPlan;
  formKey: number;
  onPositionCreated?:
    | ((position: NonNullable<PortfolioPositionFormState['position']>) => void)
    | undefined;
  renderContent: boolean;
  refresh: () => void;
  resetForm: () => void;
}) {
  return (
    <>
      <DialogFormHeader
        label="Ajout"
        title={copy.title}
        description={copy.description}
      />

      {renderContent ? (
        <div className="mt-6">
          <AddPortfolioPositionForm
            key={formKey}
            currentPlan={currentPlan}
            initialValues={{
              accountId,
              accountKind,
              assetType:
                getDefaultPortfolioPositionAssetTypeForAccountKind(accountKind),
              bondCouponRate: '',
              bondIssuer: '',
              bondMaturityDate: '',
              bondNominalValue: '',
              cryptoCustody: '',
              cryptoNetwork: '',
              fundProvider: '',
              fundShareClass: '',
              isin: '',
              label: '',
              scpiSharePrice: '',
              scpiWithdrawalPrice: '',
              symbol: '',
            }}
            onCancel={resetForm}
            onSuccess={(state) => {
              if (state.position) {
                onPositionCreated?.(state.position);
              }

              resetForm();
              if (!onPositionCreated) {
                refresh();
              }
            }}
          />
        </div>
      ) : null}
    </>
  );
}

function PortfolioPositionFormLoading() {
  return (
    <div className="mt-6 space-y-4">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-40" />
    </div>
  );
}
