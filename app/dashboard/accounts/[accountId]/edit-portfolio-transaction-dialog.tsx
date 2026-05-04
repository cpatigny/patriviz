'use client';

/**
 * @fileoverview Dialog used to edit one existing account transaction.
 */

import { useState } from 'react';
import { format } from 'date-fns';
import { Pencil } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { CardLabel } from '@/components/ui/card-label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import { AddPortfolioTransactionForm } from './add-portfolio-transaction-form';
import { preserveAccountDetailTabBeforeRefresh } from './account-detail-tab-persistence';
import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';
import { updatePortfolioTransactionAction } from './transaction-actions';

type EditPortfolioTransactionDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  hideTrigger?: boolean;
  onOpenChange?: (open: boolean) => void;
  onTransactionUpdated?:
    | ((
        transaction: NonNullable<PortfolioTransactionFormState['transaction']>,
      ) => void)
    | undefined;
  open?: boolean;
  positions: PortfolioPositionSummary[];
  transaction: PortfolioTransactionSummary;
};

/**
 * Dialog used to edit one existing transaction with the shared account-kind
 * form.
 */
export function EditPortfolioTransactionDialog({
  accountId,
  accountKind,
  hideTrigger = false,
  onOpenChange,
  onTransactionUpdated,
  open,
  positions,
  transaction,
}: EditPortfolioTransactionDialogProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = open !== undefined && onOpenChange !== undefined;
  const dialogOpen = controlled ? open : internalOpen;
  const setDialogOpen = controlled ? onOpenChange : setInternalOpen;

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={setDialogOpen}
      disablePointerDismissal
    >
      {!hideTrigger ? (
        <DialogTrigger
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-muted hover:text-white"
          aria-label={`Modifier ${transaction.id}`}
        >
          <Pencil aria-hidden="true" className="h-4 w-4" />
        </DialogTrigger>
      ) : null}

      <DialogContent>
        <DialogHeader>
          <CardLabel>Édition</CardLabel>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Modifier l’opération
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-muted-foreground">
            Ajustez la date, le montant ou les informations de position de cette
            opération.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6">
          <AddPortfolioTransactionForm
            action={updatePortfolioTransactionAction}
            initialValues={createInitialTransactionFormValues(
              accountId,
              transaction,
            )}
            accountKind={accountKind}
            positions={positions}
            onCancel={() => setDialogOpen(false)}
            onSuccess={(state) => {
              if (state.transaction) {
                onTransactionUpdated?.(state.transaction);
              }

              setDialogOpen(false);
              preserveAccountDetailTabBeforeRefresh();
              router.refresh();
            }}
            pendingLabel="Enregistrement..."
            submitLabel="Enregistrer"
            successMode="close"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Builds the shared transaction-form values from one existing transaction.
 */
function createInitialTransactionFormValues(
  accountId: string,
  transaction: PortfolioTransactionSummary,
) {
  return {
    accountId,
    amount: transaction.amount,
    description: transaction.description ?? '',
    executedAt: format(transaction.executedAt, 'yyyy-MM-dd'),
    feeAmount: transaction.feeAmount ?? '',
    kind: transaction.kind,
    positionId: transaction.portfolioPositionId ?? '',
    quantity: transaction.quantity ?? '',
    transactionId: transaction.id,
    unitPrice: transaction.unitPrice ?? '',
  };
}
