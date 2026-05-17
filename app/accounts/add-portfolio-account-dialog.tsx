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
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { getAccountRoute } from '@/lib/constants/routes';

import { createPortfolioAccountAction } from './actions';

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
  redirectToCreatedAccount = true,
}: {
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
              initialValues={{
                institution: '',
                kind: PORTFOLIO_ACCOUNT_KINDS.pea,
                name: '',
              }}
              onCancel={() => setOpen(false)}
              successMode="close"
              onSuccess={(state) => {
                if (redirectToCreatedAccount && state.accountId) {
                  router.push(getAccountRoute(state.accountId));
                  return;
                }

                setOpen(false);
                router.refresh();
              }}
            />
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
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
