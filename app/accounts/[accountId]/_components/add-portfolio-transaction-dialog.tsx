'use client';

/**
 * @fileoverview Dialog wrapper for creating account transactions, including
 * optional controlled opening and prefilled transaction context.
 */

import { Plus } from 'lucide-react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
  SecondaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';

import { AddPortfolioTransactionForm } from './add-portfolio-transaction-form';
import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';
import { createPortfolioTransactionAction } from '../_actions/transaction-actions';
import { useAccountDetailMutationDialog } from '../_hooks/use-account-detail-mutation-dialog';
import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';

const DEFAULT_TRANSACTION_DIALOG_TITLE = 'Ajouter une opération';
const DEFAULT_TRANSACTION_DIALOG_DESCRIPTION =
  'Enregistrez un versement, un retrait, un achat, une vente, un revenu de support ou des frais déjà passés sur ce compte d’investissement.';

export type AddPortfolioTransactionDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  currentPlan?: BillingPlan;
  dialogDescription?: string;
  dialogTitle?: string;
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
  positions: PortfolioPositionHoldingSummary[];
  triggerClassName?: string | undefined;
  triggerLabel?: string;
  triggerStyle?: 'primary' | 'secondary';
  transactionLimitReached?: boolean;
};

/**
 * Client-side dialog trigger and container for the account transaction form.
 */
export function AddPortfolioTransactionDialog({
  accountId,
  accountKind,
  accountOpenedAt,
  currentPlan = BILLING_PLANS.free,
  dialogDescription,
  dialogTitle,
  hideTrigger = false,
  initialKind = PORTFOLIO_TRANSACTION_KINDS.buy,
  initialPositionId = '',
  onOpenChange,
  onTransactionCreated,
  open,
  positions,
  triggerClassName,
  triggerLabel = 'Ajouter une opération',
  triggerStyle = 'primary',
  transactionLimitReached = false,
}: AddPortfolioTransactionDialogProps) {
  const { closeAndRefresh, dialogOpen, setDialogOpen } =
    useAccountDetailMutationDialog({
      onOpenChange,
      open,
    });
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
  const dialogCopy = getTransactionDialogCopy({
    dialogDescription,
    dialogTitle,
  });

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={setDialogOpen}
      disablePointerDismissal={!transactionLimitReached}
    >
      {!hideTrigger
        ? renderTransactionDialogTrigger({
            triggerClassName,
            triggerLabel,
            triggerStyle,
          })
        : null}

      <DialogContent>
        {transactionLimitReached ? (
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="transactions"
          />
        ) : (
          <>
            <DialogFormHeader
              label="Ajout"
              title={dialogCopy.title}
              description={dialogCopy.description}
            />

            <div className="mt-6">
              <AddPortfolioTransactionForm
                key={formKey}
                action={createPortfolioTransactionAction}
                accountOpenedAt={accountOpenedAt}
                currentPlan={currentPlan}
                initialValues={initialValues}
                accountKind={accountKind}
                positions={positions}
                onCancel={() => setDialogOpen(false)}
                onSuccess={(state) => {
                  if (state.transaction) {
                    onTransactionCreated?.(state.transaction);
                  }

                  closeAndRefresh();
                }}
              />
            </div>
          </>
        )}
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

function getTransactionDialogCopy({
  dialogDescription,
  dialogTitle,
}: {
  dialogDescription: string | undefined;
  dialogTitle: string | undefined;
}) {
  return {
    description: dialogDescription ?? DEFAULT_TRANSACTION_DIALOG_DESCRIPTION,
    title: dialogTitle ?? DEFAULT_TRANSACTION_DIALOG_TITLE,
  };
}

function renderTransactionDialogTrigger({
  triggerClassName,
  triggerLabel,
  triggerStyle,
}: {
  triggerClassName: string | undefined;
  triggerLabel: string;
  triggerStyle: NonNullable<AddPortfolioTransactionDialogProps['triggerStyle']>;
}) {
  if (triggerStyle === 'secondary') {
    return (
      <SecondaryDialogTrigger className={triggerClassName}>
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span>{triggerLabel}</span>
      </SecondaryDialogTrigger>
    );
  }

  return (
    <PrimaryDialogTrigger className={triggerClassName}>
      <Plus aria-hidden="true" className="h-4 w-4" />
      <span>{triggerLabel}</span>
    </PrimaryDialogTrigger>
  );
}
