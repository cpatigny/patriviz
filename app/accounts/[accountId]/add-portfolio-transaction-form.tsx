'use client';

/**
 * @fileoverview Shared portfolio-transaction form for account-level and
 * position-linked operations.
 */

import * as React from 'react';
import { useActionState, useEffect, useRef, useState } from 'react';

import { FormFieldLabel } from '@/components/ui/form-field-label';
import { StatusAlert } from '@/components/ui/status-alert';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import { PortfolioPositionComboboxField } from './portfolio-position-combobox-field';
import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';
import { AccountDialogFormActions } from './account-detail-section-primitives';
import {
  OperationKindField,
  PortfolioTransactionDescriptionField,
  PortfolioTransactionPrimaryFields,
  PortfolioTransactionTradeFields,
  SellHoldingWarning,
  focusPortfolioTransactionField,
  getEmptySellHoldingWarning,
  getPortfolioTransactionPositionCapabilities,
  getPortfolioTransactionUiState,
  getSellExceedsHoldingWarning,
} from './portfolio-transaction-form-fields';

const DEFAULT_PORTFOLIO_TRANSACTION_KIND = PORTFOLIO_TRANSACTION_KINDS.buy;

const INITIAL_PORTFOLIO_TRANSACTION_FORM_STATE: PortfolioTransactionFormState =
  {
    amountError: null,
    focusField: null,
    message: null,
    status: 'idle',
  };

/**
 * Controlled form values used to create or edit one portfolio transaction.
 */
export type PortfolioTransactionFormValues = {
  accountId: string;
  amount: string;
  description: string;
  executedAt: string;
  feeAmount: string;
  kind: PortfolioTransactionKind;
  positionId: string;
  quantity: string;
  transactionId?: string;
  unitPrice: string;
};

type AddPortfolioTransactionFormProps = {
  action: (
    state: PortfolioTransactionFormState,
    formData: FormData,
  ) => Promise<PortfolioTransactionFormState>;
  accountKind: PortfolioAccountKind;
  initialValues: PortfolioTransactionFormValues;
  positions: PortfolioPositionHoldingSummary[];
  onCancel?: () => void;
  onSuccess?: (state: PortfolioTransactionFormState) => void;
  pendingLabel?: string;
  submitLabel?: string;
  successMode?: 'close' | 'reset';
};

/**
 * Shared portfolio-transaction form used for account operation creation and
 * editing.
 */
export function AddPortfolioTransactionForm({
  action,
  accountKind,
  initialValues,
  positions,
  onCancel,
  onSuccess,
  pendingLabel = 'Ajout...',
  submitLabel = 'Ajouter',
  successMode = 'reset',
}: AddPortfolioTransactionFormProps) {
  const amountInputRef = useRef<HTMLInputElement>(null);
  const dateButtonRef = useRef<HTMLButtonElement>(null);
  const feeAmountInputRef = useRef<HTMLInputElement>(null);
  const positionInputRef = useRef<HTMLInputElement>(null);
  const quantityInputRef = useRef<HTMLInputElement>(null);
  const unitPriceInputRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<PortfolioTransactionKind>(
    initialValues.kind,
  );
  const [executedAt, setExecutedAt] = useState(initialValues.executedAt);
  const [amount, setAmount] = useState(initialValues.amount);
  const [description, setDescription] = useState(initialValues.description);
  const [feeAmount, setFeeAmount] = useState(initialValues.feeAmount);
  const [quantity, setQuantity] = useState(initialValues.quantity);
  const [selectedPositionId, setSelectedPositionId] = useState(
    initialValues.positionId,
  );
  const [unitPrice, setUnitPrice] = useState(initialValues.unitPrice);
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_PORTFOLIO_TRANSACTION_FORM_STATE,
  );
  const selectedPosition =
    positions.find((position) => position.id === selectedPositionId) ?? null;
  const selectedPositionCapabilities =
    getPortfolioTransactionPositionCapabilities(accountKind, selectedPosition);
  const selectedTradeInputMode = selectedPositionCapabilities.tradeInputMode;
  const sellExceedsHoldingWarning = getSellExceedsHoldingWarning(
    kind,
    quantity || amount,
    selectedPosition,
  );
  const emptySellHoldingWarning = getEmptySellHoldingWarning(
    kind,
    selectedPosition,
  );

  useActionStateFeedback(state, {
    onSuccess: () => {
      if (successMode === 'reset') {
        queueMicrotask(() => {
          setKind(DEFAULT_PORTFOLIO_TRANSACTION_KIND);
          setAmount('');
          setDescription('');
          setFeeAmount('');
          setQuantity('');
          setSelectedPositionId('');
          setUnitPrice('');
        });

        amountInputRef.current?.focus();
      }

      onSuccess?.(state);
    },
  });

  useEffect(() => {
    if (state.status === 'success') {
      return;
    }

    if (state.focusField === 'amount') {
      amountInputRef.current?.focus();
      return;
    }

    if (state.focusField === 'executedAt') {
      dateButtonRef.current?.focus();
      return;
    }

    focusPortfolioTransactionField(state.focusField, {
      feeAmount: feeAmountInputRef,
      positionId: positionInputRef,
      quantity: quantityInputRef,
      unitPrice: unitPriceInputRef,
    });
  }, [state.focusField, state.status]);

  const transactionUiState = getPortfolioTransactionUiState(
    kind,
    positions.length,
    selectedTradeInputMode,
  );
  const alertId = 'portfolio-transaction-form-alert';

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="accountId" value={initialValues.accountId} />
      <input type="hidden" name="kind" value={kind} />
      {initialValues.transactionId ? (
        <input
          type="hidden"
          name="transactionId"
          value={initialValues.transactionId}
        />
      ) : null}

      {state.status === 'error' && state.message ? (
        <StatusAlert
          id={alertId}
          className="rounded-xl !px-4 !py-4"
          variant="error"
          description={state.message}
        />
      ) : null}

      <div className="space-y-2">
        <FormFieldLabel required>Type d’opération</FormFieldLabel>
        <OperationKindField
          accountKind={accountKind}
          disabled={pending}
          value={kind}
          onValueChange={(nextValue) =>
            setKind(nextValue ?? DEFAULT_PORTFOLIO_TRANSACTION_KIND)
          }
        />
      </div>

      <PortfolioTransactionPrimaryFields
        alertId={alertId}
        amount={amount}
        amountInputRef={amountInputRef}
        amountInvalid={Boolean(state.amountError)}
        buttonRef={dateButtonRef}
        disabled={pending}
        executedAt={executedAt}
        kind={kind}
        positionCapabilities={selectedPositionCapabilities}
        quantity={quantity}
        quantityInputRef={quantityInputRef}
        selectedPosition={selectedPosition}
        showAlertDescription={Boolean(state.message)}
        showsAmountInput={transactionUiState.showsAmountInput}
        onAmountChange={setAmount}
        onExecutedAtChange={setExecutedAt}
        onQuantityChange={setQuantity}
      />

      <SellHoldingWarning
        emptyDescription={emptySellHoldingWarning}
        exceedsDescription={sellExceedsHoldingWarning}
      />

      {transactionUiState.isPositionLinkedOperation && (
        <PortfolioPositionComboboxField
          ref={positionInputRef}
          alertId={alertId}
          ariaLabel="Position concernée"
          id="portfolio-transaction-position"
          disabled={pending}
          label="Position concernée"
          positions={positions}
          required
          selectedPositionId={selectedPositionId}
          showAlertDescription={Boolean(state.message)}
          onValueChange={setSelectedPositionId}
        />
      )}

      {transactionUiState.showsMissingPositionNotice ? (
        <StatusAlert
          variant="warning"
          title="Aucune position disponible"
          description="Créez d’abord une position dans ce compte pour enregistrer une ouverture, un achat, une vente ou un dividende."
          className="rounded-xl"
        />
      ) : null}

      {transactionUiState.isTradeOperation ? (
        <PortfolioTransactionTradeFields
          alertId={alertId}
          disabled={pending}
          feeAmount={feeAmount}
          feeAmountInputRef={feeAmountInputRef}
          showsUnitPriceInput={!transactionUiState.showsTradeAmountInput}
          positionCapabilities={selectedPositionCapabilities}
          unitPrice={unitPrice}
          unitPriceInputRef={unitPriceInputRef}
          onFeeAmountChange={setFeeAmount}
          onUnitPriceChange={setUnitPrice}
        />
      ) : null}

      <PortfolioTransactionDescriptionField
        accountKind={accountKind}
        description={description}
        disabled={pending}
        kind={kind}
        onDescriptionChange={setDescription}
      />

      <AccountDialogFormActions
        onCancel={onCancel}
        pending={pending}
        pendingLabel={pendingLabel}
        submitLabel={submitLabel}
      />
    </form>
  );
}
