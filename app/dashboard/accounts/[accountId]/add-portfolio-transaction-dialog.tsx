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
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import { AddPortfolioTransactionForm } from './add-portfolio-transaction-form';
import { createPortfolioTransactionAction } from './transaction-actions';

type AddPortfolioTransactionDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  positions: PortfolioPositionSummary[];
};

/**
 * Client-side dialog trigger and container for the account transaction form.
 */
export function AddPortfolioTransactionDialog({
  accountId,
  accountKind,
  positions,
}: AddPortfolioTransactionDialogProps) {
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
        <span>Ajouter une opération</span>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <CardLabel>Ajout</CardLabel>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Ajouter une opération
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-muted-foreground">
            Enregistrez un versement, un retrait, un achat, une vente, un
            dividende ou un frais déjà passé sur ce compte
            d&apos;investissement.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6">
          <AddPortfolioTransactionForm
            action={createPortfolioTransactionAction}
            initialValues={{
              accountId,
              amount: '',
              description: '',
              executedAt: getTodayDateInputValue(),
              feeAmount: '',
              kind: PORTFOLIO_TRANSACTION_KINDS.buy,
              positionId: '',
              quantity: '',
              unitPrice: '',
            }}
            accountKind={accountKind}
            positions={positions}
            onCancel={() => setOpen(false)}
            onSuccess={() => setOpen(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function getTodayDateInputValue() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);

  return localDate.toISOString().slice(0, 10);
}
