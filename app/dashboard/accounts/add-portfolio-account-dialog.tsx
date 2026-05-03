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
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { cn } from '@/lib/utils';

import { AddPortfolioAccountForm } from './add-portfolio-account-form';

/**
 * Client-side dialog trigger and container for the portfolio account form.
 */
export function AddPortfolioAccountDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className={cn(
          buttonVariants({ size: 'lg' }),
          'h-11 rounded-xl bg-white text-zinc-950 hover:bg-[#e3e7ec] focus-visible:ring-white/20',
        )}
      >
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span>Ajouter un compte</span>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <CardLabel>Ajout</CardLabel>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Ajouter un compte
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-muted-foreground">
            Créez un premier conteneur patrimonial pour organiser votre PEA,
            assurance-vie, CTO ou exposition crypto.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6">
          <AddPortfolioAccountForm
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
