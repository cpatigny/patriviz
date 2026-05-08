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
import {
  isEmployeeSavingsPortfolioAccountKind,
  isSingleBalancePortfolioAccountKind,
} from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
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
  const selectedTradeInputMode = selectedPositionCapabilities.tradeInputMode;
  const missingInitialPositionLabel = getMissingInitialPositionLabel(
    initialValues,
    selectedPosition,
  );
  const sellExceedsHoldingWarning = getSellExceedsHoldingWarning(
    accountKind,
    kind,
    quantity || amount,
    selectedPosition,
  );
  const emptySellHoldingWarning = getEmptySellHoldingWarning(
    accountKind,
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
  const linkedResourceCopy = getLinkedResourceCopy(accountKind);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="accountId" value={initialValues.accountId} />
      <input type="hidden" name="kind" value={kind} />
      <PortfolioTransactionIdHiddenInput
        transactionId={initialValues.transactionId}
      />

      <PortfolioTransactionFormAlerts
        alertId={alertId}
        missingInitialPositionLabel={missingInitialPositionLabel}
        state={state}
      />

      <div className="space-y-2">
        <FormFieldLabel required>Type d’opération</FormFieldLabel>
        <OperationKindField
          accountKind={accountKind}
          disabled={pending}
          positionAssetType={selectedPositionAssetType}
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
        accountKind={accountKind}
        emptyDescription={emptySellHoldingWarning}
        exceedsDescription={sellExceedsHoldingWarning}
      />

      {transactionUiState.isPositionLinkedOperation && (
        <PortfolioPositionComboboxField
          ref={positionInputRef}
          alertId={alertId}
          ariaLabel={linkedResourceCopy.fieldLabel}
          id="portfolio-transaction-position"
          disabled={pending}
          label={linkedResourceCopy.fieldLabel}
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
          title={linkedResourceCopy.emptyTitle}
          description={getMissingPositionNoticeDescription(accountKind)}
          className="rounded-xl"
        />
      ) : null}

      {transactionUiState.isTradeOperation ? (
        <PortfolioTransactionTradeFields
          accountKind={accountKind}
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
        positionAssetType={selectedPositionAssetType}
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

function getLinkedResourceCopy(accountKind: PortfolioAccountKind) {
  if (isSingleBalancePortfolioAccountKind(accountKind)) {
    return {
      emptyTitle: 'Aucun solde disponible',
      fieldLabel: 'Solde concerné',
    };
  }

  if (isEmployeeSavingsPortfolioAccountKind(accountKind)) {
    return {
      emptyTitle: 'Aucun support disponible',
      fieldLabel: 'Support concerné',
    };
  }

  return {
    emptyTitle: 'Aucune position disponible',
    fieldLabel: 'Position concernée',
  };
}

function getMissingPositionNoticeDescription(
  accountKind: PortfolioAccountKind,
) {
  if (isSingleBalancePortfolioAccountKind(accountKind)) {
    return "Le solde unique de ce compte n'est pas encore disponible. Initialisez le solde avant d'enregistrer un versement, un retrait ou un intérêt.";
  }

  if (isEmployeeSavingsPortfolioAccountKind(accountKind)) {
    return "Ajoutez d'abord un support dans ce plan pour enregistrer un versement, un arbitrage, un déblocage ou une distribution.";
  }

  return 'Créez d’abord une position dans ce compte pour enregistrer une ouverture, un achat, une vente ou un revenu.';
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
