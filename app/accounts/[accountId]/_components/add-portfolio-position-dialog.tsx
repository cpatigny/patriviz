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
};

/**
 * Client-side dialog trigger and container for the position form.
 */
export function AddPortfolioPositionDialog({
  accountId,
  accountKind,
  currentPlan = BILLING_PLANS.free,
  onPositionCreated,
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
      <PrimaryDialogTrigger>
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span>{copy.triggerLabel}</span>
      </PrimaryDialogTrigger>

      <DialogContent>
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
                  getDefaultPortfolioPositionAssetTypeForAccountKind(
                    accountKind,
                  ),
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
              onCancel={closeAndResetForm}
              onSuccess={(state) => {
                if (state.position) {
                  onPositionCreated?.(state.position);
                }

                closeAndResetForm();
                if (!onPositionCreated) {
                  refresh();
                }
              }}
            />
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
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
