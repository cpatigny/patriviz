'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { Plus } from 'lucide-react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import { AddPortfolioAccountForm } from './add-portfolio-account-form';
import { createPortfolioAccountAction } from './actions';

/**
 * Client-side dialog trigger and container for the portfolio account form.
 */
export function AddPortfolioAccountDialog() {
  const router = useRouter();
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
              router.refresh();
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
