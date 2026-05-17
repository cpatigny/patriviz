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
  PortfolioPositionAssetType,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import { PortfolioPositionComboboxField } from './portfolio-position-combobox-field';
import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';
import {
  getAccountDetailSubjectCopy,
  getMissingTransactionSubjectDescription,
} from './account-detail-copy';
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
  positionAssetType?: PortfolioPositionAssetType | '';
  positionId: string;
  positionLabel?: string;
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
  const formId = React.useId();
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
  const transactionFormState = usePortfolioTransactionDerivedState({
    accountKind,
    amount,
    initialValues,
    kind,
    positions,
    quantity,
    selectedPositionId,
    unitPrice,
  });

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

  const alertId = `${formId}-portfolio-transaction-form-alert`;
  const linkedResourceCopy = getAccountDetailSubjectCopy(accountKind);
  const positionFieldId = `${formId}-portfolio-transaction-position`;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="accountId" value={initialValues.accountId} />
      <input type="hidden" name="kind" value={kind} />
      <PortfolioTransactionIdHiddenInput
        transactionId={initialValues.transactionId}
      />

      <PortfolioTransactionFormAlerts
        alertId={alertId}
        missingInitialPositionLabel={
          transactionFormState.missingInitialPositionLabel
        }
        state={state}
      />

      <div className="space-y-2">
        <FormFieldLabel required>Type d’opération</FormFieldLabel>
        <OperationKindField
          accountKind={accountKind}
          disabled={pending}
          positionAssetType={transactionFormState.selectedPositionAssetType}
          value={kind}
          onValueChange={(nextValue) =>
            setKind(nextValue ?? DEFAULT_PORTFOLIO_TRANSACTION_KIND)
          }
        />
      </div>

      <PortfolioTransactionPrimaryFields
        accountKind={accountKind}
        alertId={alertId}
        amount={amount}
        amountInputRef={amountInputRef}
        amountInvalid={Boolean(state.amountError)}
        buttonRef={dateButtonRef}
        disabled={pending}
        executedAt={executedAt}
        kind={kind}
        positionCapabilities={transactionFormState.selectedPositionCapabilities}
        quantity={quantity}
        quantityInputRef={quantityInputRef}
        selectedPosition={transactionFormState.selectedPosition}
        showAlertDescription={Boolean(state.message)}
        showsAmountInput={transactionFormState.uiState.showsAmountInput}
        idPrefix={formId}
        onAmountChange={setAmount}
        onExecutedAtChange={setExecutedAt}
        onQuantityChange={setQuantity}
      />

      <SellHoldingWarning
        accountKind={accountKind}
        emptyDescription={transactionFormState.emptySellHoldingWarning}
        exceedsDescription={transactionFormState.sellExceedsHoldingWarning}
      />

      {transactionFormState.uiState.isPositionLinkedOperation && (
        <PortfolioPositionComboboxField
          ref={positionInputRef}
          alertId={alertId}
          ariaLabel={linkedResourceCopy.fieldLabel}
          id={positionFieldId}
          disabled={pending}
          label={linkedResourceCopy.fieldLabel}
          positions={positions}
          required
          selectedPositionId={selectedPositionId}
          showAlertDescription={Boolean(state.message)}
          onValueChange={setSelectedPositionId}
        />
      )}

      {transactionFormState.uiState.showsMissingPositionNotice ? (
        <StatusAlert
          variant="warning"
          title={linkedResourceCopy.emptyTitle}
          description={getMissingTransactionSubjectDescription(accountKind)}
          className="rounded-xl"
        />
      ) : null}

      {transactionFormState.uiState.isTradeOperation ? (
        <PortfolioTransactionTradeFields
          accountKind={accountKind}
          alertId={alertId}
          disabled={pending}
          feeAmount={feeAmount}
          feeAmountMax={transactionFormState.feeAmountMax}
          feeAmountInputRef={feeAmountInputRef}
          showsUnitPriceInput={
            !transactionFormState.uiState.showsTradeAmountInput
          }
          positionCapabilities={
            transactionFormState.selectedPositionCapabilities
          }
          unitPrice={unitPrice}
          unitPriceInputRef={unitPriceInputRef}
          idPrefix={formId}
          onFeeAmountChange={setFeeAmount}
          onUnitPriceChange={setUnitPrice}
        />
      ) : null}

      <PortfolioTransactionDescriptionField
        accountKind={accountKind}
        description={description}
        disabled={pending}
        id={`${formId}-portfolio-transaction-description`}
        kind={kind}
        positionAssetType={transactionFormState.selectedPositionAssetType}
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

function usePortfolioTransactionDerivedState({
  accountKind,
  amount,
  initialValues,
  kind,
  positions,
  quantity,
  selectedPositionId,
  unitPrice,
}: {
  accountKind: PortfolioAccountKind;
  amount: string;
  initialValues: PortfolioTransactionFormValues;
  kind: PortfolioTransactionKind;
  positions: PortfolioPositionHoldingSummary[];
  quantity: string;
  selectedPositionId: string;
  unitPrice: string;
}) {
  const selectedPosition =
    positions.find((position) => position.id === selectedPositionId) ?? null;
  const fallbackPositionAssetType = getFallbackPositionAssetType(
    initialValues,
    selectedPosition,
  );
  const selectedPositionAssetType =
    selectedPosition?.assetType ?? fallbackPositionAssetType;
  const selectedPositionCapabilities =
    getPortfolioTransactionPositionCapabilities(
      accountKind,
      selectedPosition,
      fallbackPositionAssetType,
    );
  const uiState = getPortfolioTransactionUiState(
    kind,
    positions.length,
    selectedPositionCapabilities.tradeInputMode,
  );

  return {
    emptySellHoldingWarning: getEmptySellHoldingWarning(
      accountKind,
      kind,
      selectedPosition,
    ),
    feeAmountMax: getTradeFeeAmountMax(
      kind,
      amount,
      quantity,
      unitPrice,
      uiState.showsTradeAmountInput,
    ),
    missingInitialPositionLabel: getMissingInitialPositionLabel(
      initialValues,
      selectedPosition,
    ),
    selectedPosition,
    selectedPositionAssetType,
    selectedPositionCapabilities,
    sellExceedsHoldingWarning: getSellExceedsHoldingWarning(
      accountKind,
      kind,
      quantity || amount,
      selectedPosition,
    ),
    uiState,
  };
}

function getTradeFeeAmountMax(
  kind: PortfolioTransactionKind,
  amount: string,
  quantity: string,
  unitPrice: string,
  showsTradeAmountInput: boolean,
) {
  if (!isBuyOrSellTransactionKind(kind)) {
    return undefined;
  }

  if (showsTradeAmountInput) {
    return normalizePositiveNumberInput(amount);
  }

  const normalizedQuantity = normalizePositiveNumberInput(quantity);
  const normalizedUnitPrice = normalizePositiveNumberInput(unitPrice);

  if (!normalizedQuantity || !normalizedUnitPrice) {
    return undefined;
  }

  return roundMoneyInput(
    Number(normalizedQuantity) * Number(normalizedUnitPrice),
  );
}

function isBuyOrSellTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell
  );
}

function normalizePositiveNumberInput(value: string) {
  const normalizedValue = value.trim().replace(',', '.');
  const numericValue = Number(normalizedValue);

  return Number.isFinite(numericValue) && numericValue > 0
    ? normalizedValue
    : undefined;
}

function roundMoneyInput(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    return undefined;
  }

  return (Math.round(value * 100) / 100).toFixed(2);
}

function PortfolioTransactionIdHiddenInput({
  transactionId,
}: {
  transactionId: string | undefined;
}) {
  if (!transactionId) {
    return null;
  }

  return <input type="hidden" name="transactionId" value={transactionId} />;
}

function getFallbackPositionAssetType(
  initialValues: PortfolioTransactionFormValues,
  selectedPosition: PortfolioPositionHoldingSummary | null,
) {
  if (selectedPosition) {
    return null;
  }

  return initialValues.positionAssetType || null;
}

function PortfolioTransactionFormAlerts({
  alertId,
  missingInitialPositionLabel,
  state,
}: {
  alertId: string;
  missingInitialPositionLabel: string | null;
  state: PortfolioTransactionFormState;
}) {
  return (
    <>
      {state.status === 'error' && state.message ? (
        <StatusAlert
          id={alertId}
          className="rounded-xl !px-4 !py-4"
          variant="error"
          description={state.message}
        />
      ) : null}

      {missingInitialPositionLabel ? (
        <StatusAlert
          className="rounded-xl"
          variant="warning"
          title="Position absente du suivi courant"
          description={`Cette opération reste liée à ${missingInitialPositionLabel}. Le formulaire conserve le type enregistré sur l'opération pour afficher les bons champs.`}
        />
      ) : null}
    </>
  );
}

function getMissingInitialPositionLabel(
  initialValues: PortfolioTransactionFormValues,
  selectedPosition: PortfolioPositionHoldingSummary | null,
) {
  if (
    !initialValues.transactionId ||
    !initialValues.positionId ||
    selectedPosition
  ) {
    return null;
  }

  return initialValues.positionLabel || 'une position qui n’est plus affichée';
}
