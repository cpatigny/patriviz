'use client';

import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

import { Plus } from 'lucide-react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ANALYTICS_EVENTS,
  ANALYTICS_ONBOARDING_STEPS,
  ANALYTICS_SOURCES,
  captureAnalyticsEvent,
  type AnalyticsSource,
} from '@/lib/analytics/client';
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

// Hydration snapshots need no external subscription; keep this callback stable.
const subscribeToHydration = () => () => {};

/**
 * Client-side dialog trigger and container for the portfolio account form.
 */
export function AddPortfolioAccountDialog({
  currentPlan = BILLING_PLANS.free,
  analyticsSource = ANALYTICS_SOURCES.accounts,
  portfolioAccountLimitReached = false,
  redirectToCreatedAccount = true,
  trackPortfolioCreated = false,
}: {
  analyticsSource?: AnalyticsSource;
  currentPlan?: BillingPlan;
  portfolioAccountLimitReached?: boolean;
  redirectToCreatedAccount?: boolean;
  trackPortfolioCreated?: boolean;
}) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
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
      <PrimaryDialogTrigger disabled={!hydrated}>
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
            analyticsSource={analyticsSource}
            formKey={formKey}
            hasOpened={hasOpened}
            redirectToCreatedAccount={redirectToCreatedAccount}
            routerPush={router.push}
            routerRefresh={router.refresh}
            setOpen={setOpen}
            trackPortfolioCreated={trackPortfolioCreated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PortfolioAccountCreateDialogContent({
  analyticsSource,
  currentPlan,
  formKey,
  hasOpened,
  redirectToCreatedAccount,
  routerPush,
  routerRefresh,
  setOpen,
  trackPortfolioCreated,
}: {
  analyticsSource: AnalyticsSource;
  currentPlan: BillingPlan;
  formKey: number;
  hasOpened: boolean;
  redirectToCreatedAccount: boolean;
  routerPush: (href: string) => void;
  routerRefresh: () => void;
  setOpen: (open: boolean) => void;
  trackPortfolioCreated: boolean;
}) {
  return (
    <>
      <DialogFormHeader
        label="Ajout"
        title="Ajouter un compte"
        description="Nommez le compte que vous souhaitez suivre et choisissez son enveloppe. Vous pourrez ensuite renseigner ce qu’il contient et sa valeur actuelle."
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
              captureAnalyticsEvent(ANALYTICS_EVENTS.accountAdded, {
                account_kind: state.accountKind ?? PORTFOLIO_ACCOUNT_KINDS.pea,
                onboarding_step: ANALYTICS_ONBOARDING_STEPS.account,
                source: analyticsSource,
              });

              if (trackPortfolioCreated) {
                captureAnalyticsEvent(ANALYTICS_EVENTS.portfolioCreated, {
                  onboarding_step: ANALYTICS_ONBOARDING_STEPS.account,
                  source: analyticsSource,
                });
                captureAnalyticsEvent(
                  ANALYTICS_EVENTS.onboardingStepCompleted,
                  {
                    onboarding_step: ANALYTICS_ONBOARDING_STEPS.account,
                    source: analyticsSource,
                  },
                );
              }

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
