'use client';

/**
 * @fileoverview Dialog wrapper for creating account transactions, including
 * optional controlled opening and prefilled transaction context.
 */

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
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import { AddPortfolioTransactionForm } from './add-portfolio-transaction-form';
import { preserveAccountDetailTabBeforeRefresh } from './account-detail-tab-persistence';
import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';
import { createPortfolioTransactionAction } from './transaction-actions';

type AddPortfolioTransactionDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  hideTrigger?: boolean;
  initialKind?: PortfolioTransactionKind;
  initialPositionId?: string;
  onOpenChange?: (open: boolean) => void;
  onTransactionCreated?:
    | ((
        transaction: NonNullable<PortfolioTransactionFormState['transaction']>,
      ) => void)
    | undefined;
  open?: boolean;
  positions: PortfolioPositionSummary[];
};

/**
 * Client-side dialog trigger and container for the account transaction form.
 */
export function AddPortfolioTransactionDialog({
  accountId,
  accountKind,
  hideTrigger = false,
  initialKind = PORTFOLIO_TRANSACTION_KINDS.buy,
  initialPositionId = '',
  onOpenChange,
  onTransactionCreated,
  open,
  positions,
}: AddPortfolioTransactionDialogProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = open !== undefined && onOpenChange !== undefined;
  const dialogOpen = controlled ? open : internalOpen;
  const setDialogOpen = controlled ? onOpenChange : setInternalOpen;
  const initialValues = createInitialTransactionFormValues(
    accountId,
    initialKind,
    initialPositionId,
  );
  const formKey = [
    dialogOpen ? 'open' : 'closed',
    initialValues.kind,
    initialValues.positionId || 'none',
  ].join(':');

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={setDialogOpen}
      disablePointerDismissal
    >
      {!hideTrigger ? (
        <DialogTrigger
          className={cn(
            buttonVariants({ size: 'lg' }),
            'h-11 rounded-xl bg-white text-zinc-950 hover:bg-[#e3e7ec] focus-visible:ring-white/20',
          )}
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>Ajouter une opération</span>
        </DialogTrigger>
      ) : null}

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
            key={formKey}
            action={createPortfolioTransactionAction}
            initialValues={initialValues}
            accountKind={accountKind}
            positions={positions}
            onCancel={() => setDialogOpen(false)}
            onSuccess={(state) => {
              if (state.transaction) {
                onTransactionCreated?.(state.transaction);
              }

              setDialogOpen(false);
              preserveAccountDetailTabBeforeRefresh();
              router.refresh();
            }}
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

/**
 * Builds the initial form values for one new transaction dialog session.
 */
function createInitialTransactionFormValues(
  accountId: string,
  kind: PortfolioTransactionKind,
  positionId: string,
) {
  return {
    accountId,
    amount: '',
    description: '',
    executedAt: getTodayDateInputValue(),
    feeAmount: '',
    kind,
    positionId,
    quantity: '',
    transactionId: '',
    unitPrice: '',
  };
}
