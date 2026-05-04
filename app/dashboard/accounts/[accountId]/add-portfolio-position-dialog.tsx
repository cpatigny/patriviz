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
import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import { cn } from '@/lib/utils';

import { AddPortfolioPositionForm } from './add-portfolio-position-form';
import { type PortfolioPositionFormState } from './actions';

type AddPortfolioPositionDialogProps = {
  accountId: string;
  onPositionCreated?:
    | ((position: NonNullable<PortfolioPositionFormState['position']>) => void)
    | undefined;
};

/**
 * Client-side dialog trigger and container for the position form.
 */
export function AddPortfolioPositionDialog({
  accountId,
  onPositionCreated,
}: AddPortfolioPositionDialogProps) {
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
        <span>Ajouter une position</span>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <CardLabel>Ajout</CardLabel>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Ajouter une position
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-muted-foreground">
            Créez une ligne d’actif pour pouvoir y rattacher ensuite vos
            opérations d’ouverture, d’achat, de vente ou de dividende.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6">
          <AddPortfolioPositionForm
            initialValues={{
              accountId,
              assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
              isin: '',
              label: '',
              symbol: '',
            }}
            onCancel={() => setOpen(false)}
            onSuccess={(state) => {
              if (state.position) {
                onPositionCreated?.(state.position);
              }

              setOpen(false);
              router.refresh();
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
