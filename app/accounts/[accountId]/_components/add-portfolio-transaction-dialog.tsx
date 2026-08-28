'use client';

/**
 * @fileoverview Dialog wrapper for creating account transactions, including
 * optional controlled opening and prefilled transaction context.
 */

import { useState } from 'react';
import { Plus } from 'lucide-react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  PrimaryDialogTrigger,
  SecondaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import {
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioCorporateActionKind,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';

import { AddPortfolioTransactionForm } from './add-portfolio-transaction-form';
import { AddPortfolioCorporateActionDialog } from './add-portfolio-corporate-action-dialog';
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
  initialAmount?: string | undefined;
  initialDescription?: string | undefined;
  initialExecutedAt?: string | undefined;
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

type AddPortfolioTransactionDialogBodyProps = {
  accountKind: PortfolioAccountKind;
  accountOpenedAt: string | undefined;
  currentPlan: BillingPlan;
  dialogDescription: string;
  dialogTitle: string;
  formKey: string;
  initialValues: ReturnType<typeof createInitialTransactionFormValues>;
  onCancel: () => void;
  onCorporateActionKindSelected?:
    | ((kind: PortfolioCorporateActionKind) => void)
    | undefined;
  onSuccess: (state: PortfolioTransactionFormState) => void;
  positions: PortfolioPositionHoldingSummary[];
  transactionLimitReached: boolean;
};

type NormalizedAddPortfolioTransactionDialogProps =
  AddPortfolioTransactionDialogProps & {
    currentPlan: BillingPlan;
    hideTrigger: boolean;
    initialKind: PortfolioTransactionKind;
    initialPositionId: string;
    triggerLabel: string;
    triggerStyle: NonNullable<
      AddPortfolioTransactionDialogProps['triggerStyle']
    >;
    transactionLimitReached: boolean;
  };

/**
 * Client-side dialog trigger and container for the account transaction form.
 */
export function AddPortfolioTransactionDialog(
  props: AddPortfolioTransactionDialogProps,
) {
  const normalizedProps = normalizeAddPortfolioTransactionDialogProps(props);

  return <NormalizedAddPortfolioTransactionDialog {...normalizedProps} />;
}

function NormalizedAddPortfolioTransactionDialog({
  accountId,
  accountKind,
  accountOpenedAt,
  currentPlan,
  dialogDescription,
  dialogTitle,
  hideTrigger,
  initialAmount,
  initialDescription,
  initialExecutedAt,
  initialKind,
  initialPositionId,
  onOpenChange,
  onTransactionCreated,
  open,
  positions,
  triggerClassName,
  triggerLabel,
  triggerStyle,
  transactionLimitReached,
}: NormalizedAddPortfolioTransactionDialogProps) {
  const { closeAndRefresh, dialogOpen, setDialogOpen } =
    useAccountDetailMutationDialog({
      onOpenChange,
      open,
    });
  const [corporateActionKind, setCorporateActionKind] =
    useState<PortfolioCorporateActionKind | null>(null);
  const [selectedTransactionKind, setSelectedTransactionKind] =
    useState<PortfolioTransactionKind | null>(null);
  const initialValues = createInitialTransactionFormValues(
    accountId,
    selectedTransactionKind ?? initialKind,
    initialPositionId,
    {
      amount: initialAmount,
      description: initialDescription,
      executedAt: initialExecutedAt,
    },
  );
  const formKey = createTransactionFormKey(dialogOpen, initialValues);
  const dialogCopy = getTransactionDialogCopy({
    dialogDescription,
    dialogTitle,
  });
  const onSuccess = createTransactionSuccessHandler({
    closeAndRefresh,
    onTransactionCreated,
  });
  const corporateActionsEnabled = positions.some(
    (position) =>
      position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock ||
      position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf,
  );

  return (
    <>
      <Dialog
        open={dialogOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setCorporateActionKind(null);
            setSelectedTransactionKind(null);
          }
          setDialogOpen(nextOpen);
        }}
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
          <AddPortfolioTransactionDialogBody
            accountKind={accountKind}
            accountOpenedAt={accountOpenedAt}
            currentPlan={currentPlan}
            dialogDescription={dialogCopy.description}
            dialogTitle={dialogCopy.title}
            formKey={formKey}
            initialValues={initialValues}
            onCancel={() => setDialogOpen(false)}
            onCorporateActionKindSelected={
              corporateActionsEnabled
                ? (kind) => {
                    setCorporateActionKind(kind);
                    setDialogOpen(false);
                  }
                : undefined
            }
            onSuccess={onSuccess}
            positions={positions}
            transactionLimitReached={transactionLimitReached}
          />
        </DialogContent>
      </Dialog>
      {corporateActionKind ? (
        <AddPortfolioCorporateActionDialog
          accountId={accountId}
          accountKind={accountKind}
          hideTrigger
          initialKind={corporateActionKind}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setCorporateActionKind(null);
              setDialogOpen(false);
            }
          }}
          onTransactionKindSelected={(nextKind) => {
            setSelectedTransactionKind(nextKind);
            setCorporateActionKind(null);
            setDialogOpen(true);
          }}
          open
          positions={positions}
          transactionLimitReached={transactionLimitReached}
        />
      ) : null}
    </>
  );
}

function normalizeAddPortfolioTransactionDialogProps(
  props: AddPortfolioTransactionDialogProps,
): NormalizedAddPortfolioTransactionDialogProps {
  return {
    ...props,
    currentPlan: props.currentPlan ?? BILLING_PLANS.free,
    hideTrigger: props.hideTrigger ?? false,
    initialKind: props.initialKind ?? PORTFOLIO_TRANSACTION_KINDS.buy,
    initialPositionId: props.initialPositionId ?? '',
    triggerLabel: props.triggerLabel ?? 'Ajouter une opération',
    triggerStyle: props.triggerStyle ?? 'primary',
    transactionLimitReached: props.transactionLimitReached ?? false,
  };
}

function createTransactionFormKey(
  dialogOpen: boolean,
  initialValues: ReturnType<typeof createInitialTransactionFormValues>,
) {
  return [
    dialogOpen ? 'open' : 'closed',
    initialValues.kind,
    initialValues.positionId || 'none',
    initialValues.amount || 'no-amount',
    initialValues.description || 'no-description',
    initialValues.executedAt || 'no-date',
  ].join(':');
}

function createTransactionSuccessHandler({
  closeAndRefresh,
  onTransactionCreated,
}: {
  closeAndRefresh: () => void;
  onTransactionCreated: AddPortfolioTransactionDialogProps['onTransactionCreated'];
}) {
  return (state: PortfolioTransactionFormState) => {
    if (state.transaction) {
      onTransactionCreated?.(state.transaction);
    }

    closeAndRefresh();
  };
}

function AddPortfolioTransactionDialogBody({
  accountKind,
  accountOpenedAt,
  currentPlan,
  dialogDescription,
  dialogTitle,
  formKey,
  initialValues,
  onCancel,
  onCorporateActionKindSelected,
  onSuccess,
  positions,
  transactionLimitReached,
}: AddPortfolioTransactionDialogBodyProps) {
  if (transactionLimitReached) {
    return (
      <BillingQuotaUpgradeDialogContent
        currentPlan={currentPlan}
        reason="transactions"
      />
    );
  }

  return (
    <>
      <DialogFormHeader
        label="Ajout"
        title={dialogTitle}
        description={dialogDescription}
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
          onCancel={onCancel}
          onCorporateActionKindSelected={onCorporateActionKindSelected}
          onSuccess={onSuccess}
        />
      </div>
    </>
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
  overrides: {
    amount?: string | undefined;
    description?: string | undefined;
    executedAt?: string | undefined;
  } = {},
) {
  return {
    accountId,
    amount: overrides.amount ?? '',
    description: overrides.description ?? '',
    executedAt: overrides.executedAt ?? getTodayDateInputValue(),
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
