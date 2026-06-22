'use client';

/**
 * @fileoverview Dialog used to edit one existing account transaction.
 */

import { format } from 'date-fns';
import { Pencil } from 'lucide-react';

import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { DialogFormHeader } from '@/components/ui/dialog-form';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import {
  AddPortfolioTransactionForm,
  type PortfolioTransactionFormValues,
} from './add-portfolio-transaction-form';
import { getEditableTransactionAmount } from './edit-portfolio-transaction-form-values';
import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';
import { updatePortfolioTransactionAction } from '../_actions/transaction-actions';
import { useAccountDetailMutationDialog } from '../_hooks/use-account-detail-mutation-dialog';

type EditPortfolioTransactionDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  hideTrigger?: boolean;
  onOpenChange?: (open: boolean) => void;
  onTransactionUpdated?:
    | ((
        transaction: NonNullable<PortfolioTransactionFormState['transaction']>,
      ) => void)
    | undefined;
  open?: boolean;
  positions: PortfolioPositionHoldingSummary[];
  transaction: PortfolioTransactionSummary;
};

/**
 * Dialog used to edit one existing transaction with the shared account-kind
 * form.
 */
export function EditPortfolioTransactionDialog({
  accountId,
  accountKind,
  accountOpenedAt,
  hideTrigger = false,
  onOpenChange,
  onTransactionUpdated,
  open,
  positions,
  transaction,
}: EditPortfolioTransactionDialogProps) {
  const { closeAndRefresh, dialogOpen, setDialogOpen } =
    useAccountDetailMutationDialog({
      onOpenChange,
      open,
    });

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
        <DialogFormHeader
          label="Édition"
          title="Modifier l’opération"
          description="Ajustez la date, le montant ou les informations de position de cette opération."
        />

        <div className="mt-6">
          <AddPortfolioTransactionForm
            action={updatePortfolioTransactionAction}
            accountOpenedAt={accountOpenedAt}
            initialValues={createInitialTransactionFormValues(
              accountId,
              accountKind,
              transaction,
            )}
            accountKind={accountKind}
            positions={positions}
            onCancel={() => setDialogOpen(false)}
            onSuccess={(state) => {
              if (state.transaction) {
                onTransactionUpdated?.(state.transaction);
              }

              closeAndRefresh();
            }}
            pendingLabel="Enregistrement…"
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
  accountKind: PortfolioAccountKind,
  transaction: PortfolioTransactionSummary,
): PortfolioTransactionFormValues {
  return {
    accountId,
    amount: getEditableTransactionAmount(accountKind, transaction),
    description: transaction.description ?? '',
    executedAt: format(transaction.executedAt, 'yyyy-MM-dd'),
    feeAmount: transaction.feeAmount ?? '',
    kind: transaction.kind,
    positionAssetType: transaction.assetType ?? '',
    positionId: transaction.portfolioPositionId ?? '',
    positionLabel: transaction.assetLabel ?? '',
    quantity: transaction.quantity ?? '',
    transactionId: transaction.id,
    unitPrice: transaction.unitPrice ?? '',
  };
}
