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
export function AddPortfolioAccountDialog() {
  const { refresh } = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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

        {open ? (
          <div className="mt-6">
            <AddPortfolioAccountForm
              action={createPortfolioAccountAction}
              initialValues={{
                institution: '',
                kind: PORTFOLIO_ACCOUNT_KINDS.pea,
                name: '',
              }}
              onCancel={() => setOpen(false)}
              onSuccess={() => {
                setOpen(false);
                refresh();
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
    <div className="mt-6 space-y-4">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-40" />
    </div>
  );
}
