'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

import { Plus } from 'lucide-react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { Skeleton } from '@/components/ui/skeleton';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { getAccountRoute } from '@/lib/constants/routes';

import { createPortfolioAccountAction } from './actions';
import { BillingQuotaUpgradeDialogContent } from './billing-quota-upgrade-dialog-content';

const AddPortfolioAccountForm = dynamic(
  () =>
    import('./add-portfolio-account-form').then(
      (module) => module.AddPortfolioAccountForm,
    ),
  {
    loading: () => <PortfolioAccountFormLoading />,
  },
);

/**
 * Client-side dialog trigger and container for the portfolio account form.
 */
export function AddPortfolioAccountDialog({
  currentPlan = BILLING_PLANS.free,
  portfolioAccountLimitReached = false,
  redirectToCreatedAccount = true,
}: {
  currentPlan?: BillingPlan;
  portfolioAccountLimitReached?: boolean;
  redirectToCreatedAccount?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [formKey, setFormKey] = useState(0);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);

    if (nextOpen) {
      setHasOpened(true);
      setFormKey((currentKey) => currentKey + 1);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <PrimaryDialogTrigger>
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span>Ajouter un compte</span>
      </PrimaryDialogTrigger>

      <DialogContent>
        {portfolioAccountLimitReached ? (
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="portfolioAccounts"
          />
        ) : (
          <PortfolioAccountCreateDialogContent
            currentPlan={currentPlan}
            formKey={formKey}
            hasOpened={hasOpened}
            redirectToCreatedAccount={redirectToCreatedAccount}
            routerPush={router.push}
            routerRefresh={router.refresh}
            setOpen={setOpen}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PortfolioAccountCreateDialogContent({
  currentPlan,
  formKey,
  hasOpened,
  redirectToCreatedAccount,
  routerPush,
  routerRefresh,
  setOpen,
}: {
  currentPlan: BillingPlan;
  formKey: number;
  hasOpened: boolean;
  redirectToCreatedAccount: boolean;
  routerPush: (href: string) => void;
  routerRefresh: () => void;
  setOpen: (open: boolean) => void;
}) {
  return (
    <>
      <DialogFormHeader
        label="Ajout"
        title="Ajouter un compte"
        description="Créez un premier conteneur patrimonial pour organiser votre PEA, assurance-vie, CTO ou exposition crypto."
      />

      {hasOpened ? (
        <div className="mt-6">
          <AddPortfolioAccountForm
            key={formKey}
            action={createPortfolioAccountAction}
            currentPlan={currentPlan}
            initialValues={{
              institution: '',
              kind: PORTFOLIO_ACCOUNT_KINDS.pea,
              name: '',
            }}
            onCancel={() => setOpen(false)}
            successMode="close"
            onSuccess={(state) => {
              if (redirectToCreatedAccount && state.accountId) {
                routerPush(getAccountRoute(state.accountId));
                return;
              }

              setOpen(false);
              routerRefresh();
            }}
          />
        </div>
      ) : null}
    </>
  );
}

function PortfolioAccountFormLoading() {
  return (
    <div className="mt-6 space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-4 w-28 rounded-full" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-4 w-5/6 rounded-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-4 w-full rounded-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-4 w-4/5 rounded-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-32 rounded-full" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-4 w-full rounded-full" />
      </div>
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <Skeleton className="h-11 w-full rounded-xl sm:w-24" />
        <Skeleton className="h-11 w-full rounded-xl sm:w-28" />
      </div>
    </div>
  );
}
