'use client';

import { useState } from 'react';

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
import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import { cn } from '@/lib/utils';

import { AddPortfolioPositionForm } from './add-portfolio-position-form';

/**
 * Client-side dialog trigger and container for the manual position form.
 */
export function AddPortfolioPositionDialog({
  accountId,
}: {
  accountId: string;
}) {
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
        <span>Ajouter une position</span>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <CardLabel>Ajout</CardLabel>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Ajouter une position
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-muted-foreground">
            Renseignez une ligne manuelle pour représenter ce que vous détenez
            déjà dans ce compte d’investissement.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6">
          <AddPortfolioPositionForm
            initialValues={{
              accountId,
              assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
              isin: '',
              label: '',
              quantity: '',
              symbol: '',
            }}
            onCancel={() => setOpen(false)}
            onSuccess={() => setOpen(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
