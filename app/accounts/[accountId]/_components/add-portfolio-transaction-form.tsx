'use client';

/**
 * @fileoverview Shared portfolio-transaction form for account-level and
 * position-linked operations.
 */

import * as React from 'react';
import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { StatusAlert } from '@/components/ui/status-alert';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import {
  getPortfolioAccountBehavior,
  isSingleBalancePortfolioAccountKind,
} from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioCorporateActionKind,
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
import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';
import { useBillingQuotaDialogState } from '../../use-billing-quota-dialog-state';
import {
  getTodayDateInputValue,
  isDateInputAfterMaximum,
  isDateInputBeforeMinimum,
} from './portfolio-date-field';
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
const ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE =
  'La date ne peut pas être antérieure à l’ouverture du compte.';
const FUTURE_HISTORY_DATE_MESSAGE = 'La date ne peut pas être dans le futur.';
const BALANCE_TRANSACTION_IMPACT_COPY = {
  [PORTFOLIO_TRANSACTION_KINDS.positionOpening]:
    'Définit le solde de départ du suivi. Les prochains mouvements expliqueront son évolution.',
  [PORTFOLIO_TRANSACTION_KINDS.buy]:
    'Ajoute un versement dans les mouvements du compte.',
  [PORTFOLIO_TRANSACTION_KINDS.sell]:
    'Ajoute un retrait dans les mouvements du compte.',
  [PORTFOLIO_TRANSACTION_KINDS.dividend]:
    'Ajoute un intérêt dans les mouvements du compte.',
  [PORTFOLIO_TRANSACTION_KINDS.cashDeposit]:
    'Met à jour le suivi des mouvements de ce compte.',
  [PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal]:
    'Met à jour le suivi des mouvements de ce compte.',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageIn]:
    'Met à jour le suivi des mouvements de ce compte.',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageOut]:
    'Met à jour le suivi des mouvements de ce compte.',
  [PORTFOLIO_TRANSACTION_KINDS.fee]:
    'Met à jour le suivi des mouvements de ce compte.',
} as const satisfies Record<PortfolioTransactionKind, string>;
const TERM_DEPOSIT_TRANSACTION_IMPACT_COPY = {
  [PORTFOLIO_TRANSACTION_KINDS.positionOpening]:
    'Le versement initial sert à retracer les mouvements. La valeur affichée dans le patrimoine et les analyses se saisit ensuite avec Ajouter la valeur du compte.',
  [PORTFOLIO_TRANSACTION_KINDS.buy]:
    'Ajoute un versement dans les mouvements du compte.',
  [PORTFOLIO_TRANSACTION_KINDS.sell]:
    'Ajoute un retrait dans les mouvements du compte.',
  [PORTFOLIO_TRANSACTION_KINDS.dividend]:
    'Ajoute un intérêt reçu dans les mouvements du compte.',
  [PORTFOLIO_TRANSACTION_KINDS.cashDeposit]:
    'Met à jour le suivi des mouvements de ce compte.',
  [PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal]:
    'Met à jour le suivi des mouvements de ce compte.',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageIn]:
    'Met à jour le suivi des mouvements de ce compte.',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageOut]:
    'Met à jour le suivi des mouvements de ce compte.',
  [PORTFOLIO_TRANSACTION_KINDS.fee]:
    'Met à jour le suivi des mouvements de ce compte.',
} as const satisfies Record<PortfolioTransactionKind, string>;
const SUPPORT_TRANSACTION_IMPACT_COPY = {
  [PORTFOLIO_TRANSACTION_KINDS.positionOpening]:
    'Sert de point de départ pour suivre le support, sans ressaisir tout l’historique.',
  [PORTFOLIO_TRANSACTION_KINDS.buy]:
    'Ajoute un investissement sur ce support et met à jour le montant investi.',
  [PORTFOLIO_TRANSACTION_KINDS.sell]:
    'Enregistre une sortie de ce support, comme un rachat ou un arbitrage sortant.',
  [PORTFOLIO_TRANSACTION_KINDS.dividend]:
    'Enregistre une distribution liée au support, sans modifier sa valeur actuelle.',
  [PORTFOLIO_TRANSACTION_KINDS.cashDeposit]:
    'Ajoute un versement disponible avant investissement.',
  [PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal]:
    'Enregistre un retrait ou un rachat depuis ce compte.',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageIn]:
    'Ajoute un investissement sur ce support et met à jour le montant investi.',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageOut]:
    'Enregistre une sortie de ce support, comme un rachat ou un arbitrage sortant.',
  [PORTFOLIO_TRANSACTION_KINDS.fee]: 'Enregistre des frais liés à ce compte.',
} as const satisfies Record<PortfolioTransactionKind, string>;
const POSITION_TRANSACTION_IMPACT_COPY = {
  [PORTFOLIO_TRANSACTION_KINDS.positionOpening]:
    'Sert de point de départ pour suivre la détention, sans ressaisir tout l’historique.',
  [PORTFOLIO_TRANSACTION_KINDS.buy]:
    'Ajoute un achat sur ce support, réduit le solde espèces et met à jour le prix de revient.',
  [PORTFOLIO_TRANSACTION_KINDS.sell]:
    'Enregistre une vente de ce support et augmente le solde espèces.',
  [PORTFOLIO_TRANSACTION_KINDS.dividend]:
    'Ajoute un revenu au solde espèces, sans modifier la quantité détenue.',
  [PORTFOLIO_TRANSACTION_KINDS.cashDeposit]:
    'Ajoute un versement au solde espèces du compte.',
  [PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal]:
    'Enregistre un retrait depuis le solde espèces du compte.',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageIn]:
    'Ajoute un achat sur ce support, réduit le solde espèces et met à jour le prix de revient.',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageOut]:
    'Enregistre une vente de ce support et augmente le solde espèces.',
  [PORTFOLIO_TRANSACTION_KINDS.fee]:
    'Enregistre des frais et réduit le solde espèces.',
} as const satisfies Record<PortfolioTransactionKind, string>;

const INITIAL_PORTFOLIO_TRANSACTION_FORM_STATE: PortfolioTransactionFormState =
  {
    amountError: null,
    focusField: null,
    message: null,
    status: 'idle',
  };

type PortfolioTransactionDerivedState = ReturnType<
  typeof usePortfolioTransactionDerivedState
>;
type PortfolioTransactionFormFieldsState = ReturnType<
  typeof usePortfolioTransactionFormValues
>;
type AccountDetailSubjectCopy = ReturnType<typeof getAccountDetailSubjectCopy>;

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
  accountOpenedAt?: string | undefined;
  currentPlan?: BillingPlan;
  initialValues: PortfolioTransactionFormValues;
  positions: PortfolioPositionHoldingSummary[];
  onCancel?: () => void;
  onCorporateActionKindSelected?:
    | ((kind: PortfolioCorporateActionKind) => void)
    | undefined;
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
  accountOpenedAt,
  currentPlan = BILLING_PLANS.free,
  initialValues,
  positions,
  onCancel,
  onCorporateActionKindSelected,
  onSuccess,
  pendingLabel = 'Ajout…',
  submitLabel = 'Ajouter',
  successMode = 'reset',
}: AddPortfolioTransactionFormProps) {
  const amountInputRef = useRef<HTMLInputElement>(null);
  const dateButtonRef = useRef<HTMLInputElement>(null);
  const feeAmountInputRef = useRef<HTMLInputElement>(null);
  const formId = React.useId();
  const positionInputRef = useRef<HTMLInputElement>(null);
  const quantityInputRef = useRef<HTMLInputElement>(null);
  const unitPriceInputRef = useRef<HTMLInputElement>(null);
  const defaultPositionId = getDefaultTransactionPositionId(
    accountKind,
    positions,
  );
  const formFields = usePortfolioTransactionFormValues(
    initialValues,
    defaultPositionId,
  );
  const [state, formAction, pending] = useActionState(
    useCallback(
      async (
        previousState: PortfolioTransactionFormState,
        formData: FormData,
      ): Promise<PortfolioTransactionFormState> => {
        return action(previousState, formData);
      },
      [action],
    ),
    INITIAL_PORTFOLIO_TRANSACTION_FORM_STATE,
  );
  const quotaDialog = useBillingQuotaDialogState(state);
  const transactionFormState = usePortfolioTransactionDerivedState({
    accountKind,
    amount: formFields.values.amount,
    initialValues,
    kind: formFields.values.kind,
    positions,
    quantity: formFields.values.quantity,
    selectedPositionId: formFields.values.selectedPositionId,
    unitPrice: formFields.values.unitPrice,
  });
  const todayDateInputValue = getTodayDateInputValue();
  const dateBoundaryError = getAccountHistoryDateBoundaryError(
    formFields.values.executedAt,
    accountOpenedAt,
    todayDateInputValue,
  );

  useActionStateFeedback(state, {
    onSuccess: () => {
      if (successMode === 'reset') {
        queueMicrotask(() => {
          formFields.resetAfterSuccess();
        });

        amountInputRef.current?.focus();
      }

      onSuccess?.(state);
    },
  });

  usePortfolioTransactionErrorFocus(state, {
    amount: amountInputRef,
    executedAt: dateButtonRef,
    feeAmount: feeAmountInputRef,
    positionId: positionInputRef,
    quantity: quantityInputRef,
    unitPrice: unitPriceInputRef,
  });

  const alertId = `${formId}-portfolio-transaction-form-alert`;
  const linkedResourceCopy = getAccountDetailSubjectCopy(accountKind);
  const positionFieldId = `${formId}-portfolio-transaction-position`;

  return (
    <>
      <form
        action={formAction}
        className="space-y-4"
        onSubmit={(event) => {
          quotaDialog.resetDismissal();

          if (!dateBoundaryError) {
            return;
          }

          event.preventDefault();
          dateButtonRef.current?.focus();
        }}
      >
        <PortfolioTransactionHiddenInputs
          accountId={initialValues.accountId}
          kind={formFields.values.kind}
          transactionId={initialValues.transactionId}
        />

        <PortfolioTransactionFormAlerts
          alertId={alertId}
          missingInitialPositionLabel={
            transactionFormState.missingInitialPositionLabel
          }
          state={state}
        />

        <PortfolioTransactionFormFields
          accountKind={accountKind}
          alertId={alertId}
          amountInputRef={amountInputRef}
          dateButtonRef={dateButtonRef}
          disabled={pending}
          dateError={dateBoundaryError}
          dateMax={todayDateInputValue}
          feeAmountInputRef={feeAmountInputRef}
          fieldCopy={linkedResourceCopy}
          formFields={formFields}
          formId={formId}
          onCorporateActionKindSelected={onCorporateActionKindSelected}
          positions={positions}
          positionFieldId={positionFieldId}
          positionInputRef={positionInputRef}
          quantityInputRef={quantityInputRef}
          state={state}
          transactionFormState={transactionFormState}
          unitPriceInputRef={unitPriceInputRef}
        />

        <AccountDialogFormActions
          disabled={Boolean(dateBoundaryError)}
          onCancel={onCancel}
          pending={pending}
          pendingLabel={pendingLabel}
          submitLabel={submitLabel}
        />
      </form>

      <Dialog open={quotaDialog.open} onOpenChange={quotaDialog.onOpenChange}>
        <DialogContent>
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="transactions"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function PortfolioTransactionHiddenInputs({
  accountId,
  kind,
  transactionId,
}: {
  accountId: string;
  kind: PortfolioTransactionKind;
  transactionId: string | undefined;
}) {
  return (
    <>
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="kind" value={kind} />
      <PortfolioTransactionIdHiddenInput transactionId={transactionId} />
    </>
  );
}

function PortfolioTransactionFormFields({
  accountKind,
  alertId,
  amountInputRef,
  dateButtonRef,
  disabled,
  dateError,
  dateMax,
  feeAmountInputRef,
  fieldCopy,
  formFields,
  formId,
  onCorporateActionKindSelected,
  positions,
  positionFieldId,
  positionInputRef,
  quantityInputRef,
  state,
  transactionFormState,
  unitPriceInputRef,
}: {
  accountKind: PortfolioAccountKind;
  alertId: string;
  amountInputRef: React.RefObject<HTMLInputElement | null>;
  dateButtonRef: React.RefObject<HTMLInputElement | null>;
  disabled: boolean;
  dateError: string | null;
  dateMax: string;
  feeAmountInputRef: React.RefObject<HTMLInputElement | null>;
  fieldCopy: AccountDetailSubjectCopy;
  formFields: PortfolioTransactionFormFieldsState;
  formId: string;
  onCorporateActionKindSelected?:
    | ((kind: PortfolioCorporateActionKind) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  positionFieldId: string;
  positionInputRef: React.RefObject<HTMLInputElement | null>;
  quantityInputRef: React.RefObject<HTMLInputElement | null>;
  state: PortfolioTransactionFormState;
  transactionFormState: PortfolioTransactionDerivedState;
  unitPriceInputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const showAlertDescription = Boolean(state.message);

  return (
    <>
      <PortfolioTransactionKindField
        accountKind={accountKind}
        corporateActionsEnabled={Boolean(onCorporateActionKindSelected)}
        disabled={disabled}
        onCorporateActionKindSelected={onCorporateActionKindSelected}
        positionAssetType={transactionFormState.selectedPositionAssetType}
        value={formFields.values.kind}
        onValueChange={formFields.setters.setKind}
      />

      <StatusAlert
        className="rounded-xl"
        description={getPortfolioTransactionImpactDescription(
          accountKind,
          formFields.values.kind,
        )}
        title="Impact de l’opération"
        variant="info"
      />

      <PortfolioTransactionPrimaryFields
        accountKind={accountKind}
        alertId={alertId}
        amount={formFields.values.amount}
        amountInputRef={amountInputRef}
        amountInvalid={Boolean(state.amountError)}
        buttonRef={dateButtonRef}
        disabled={disabled}
        dateError={dateError}
        dateMax={dateMax}
        executedAt={formFields.values.executedAt}
        kind={formFields.values.kind}
        positionCapabilities={transactionFormState.selectedPositionCapabilities}
        quantity={formFields.values.quantity}
        quantityInputRef={quantityInputRef}
        selectedPosition={transactionFormState.selectedPosition}
        showAlertDescription={showAlertDescription}
        showsAmountInput={transactionFormState.uiState.showsAmountInput}
        showsQuantityInput={transactionFormState.uiState.showsQuantityInput}
        idPrefix={formId}
        onAmountChange={formFields.setters.setAmount}
        onExecutedAtChange={formFields.setters.setExecutedAt}
        onQuantityChange={formFields.setters.setQuantity}
      />

      <SellHoldingWarning
        accountKind={accountKind}
        emptyDescription={transactionFormState.emptySellHoldingWarning}
        exceedsDescription={transactionFormState.sellExceedsHoldingWarning}
      />

      <PortfolioTransactionPositionField
        accountKind={accountKind}
        alertId={alertId}
        disabled={disabled}
        fieldCopy={fieldCopy}
        id={positionFieldId}
        inputRef={positionInputRef}
        isVisible={transactionFormState.uiState.isPositionLinkedOperation}
        positions={positions}
        selectedPositionId={formFields.values.selectedPositionId}
        showAlertDescription={showAlertDescription}
        onValueChange={formFields.setters.setSelectedPositionId}
      />

      <MissingTransactionPositionNotice
        accountKind={accountKind}
        fieldCopy={fieldCopy}
        isVisible={transactionFormState.uiState.showsMissingPositionNotice}
      />

      <PortfolioTransactionTradeFieldsSection
        accountKind={accountKind}
        alertId={alertId}
        disabled={disabled}
        feeAmount={formFields.values.feeAmount}
        feeAmountInputRef={feeAmountInputRef}
        formState={transactionFormState}
        idPrefix={formId}
        unitPrice={formFields.values.unitPrice}
        unitPriceInputRef={unitPriceInputRef}
        onFeeAmountChange={formFields.setters.setFeeAmount}
        onUnitPriceChange={formFields.setters.setUnitPrice}
      />

      <PortfolioTransactionDescriptionField
        accountKind={accountKind}
        description={formFields.values.description}
        disabled={disabled}
        id={`${formId}-portfolio-transaction-description`}
        kind={formFields.values.kind}
        positionAssetType={transactionFormState.selectedPositionAssetType}
        onDescriptionChange={formFields.setters.setDescription}
      />
    </>
  );
}

function getPortfolioTransactionImpactDescription(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
) {
  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return TERM_DEPOSIT_TRANSACTION_IMPACT_COPY[kind];
  }

  if (presentationFamily === 'balance') {
    return BALANCE_TRANSACTION_IMPACT_COPY[kind];
  }

  if (presentationFamily === 'support') {
    return SUPPORT_TRANSACTION_IMPACT_COPY[kind];
  }

  return POSITION_TRANSACTION_IMPACT_COPY[kind];
}

function PortfolioTransactionKindField({
  accountKind,
  corporateActionsEnabled,
  disabled,
  onCorporateActionKindSelected,
  positionAssetType,
  onValueChange,
  value,
}: {
  accountKind: PortfolioAccountKind;
  corporateActionsEnabled: boolean;
  disabled: boolean;
  onCorporateActionKindSelected?:
    | ((kind: PortfolioCorporateActionKind) => void)
    | undefined;
  positionAssetType: PortfolioPositionAssetType | null;
  onValueChange: (value: PortfolioTransactionKind) => void;
  value: PortfolioTransactionKind;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel required>Type d’opération</FormFieldLabel>
      <OperationKindField
        accountKind={accountKind}
        corporateActionsEnabled={corporateActionsEnabled}
        disabled={disabled}
        onCorporateActionKindChange={onCorporateActionKindSelected}
        positionAssetType={positionAssetType}
        value={value}
        onValueChange={(nextValue) =>
          onValueChange(nextValue ?? DEFAULT_PORTFOLIO_TRANSACTION_KIND)
        }
      />
    </div>
  );
}

function PortfolioTransactionPositionField({
  accountKind,
  alertId,
  disabled,
  fieldCopy,
  id,
  inputRef,
  isVisible,
  positions,
  selectedPositionId,
  showAlertDescription,
  onValueChange,
}: {
  accountKind: PortfolioAccountKind;
  alertId: string;
  disabled: boolean;
  fieldCopy: AccountDetailSubjectCopy;
  id: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  isVisible: boolean;
  positions: PortfolioPositionHoldingSummary[];
  selectedPositionId: string;
  showAlertDescription: boolean;
  onValueChange: (value: string) => void;
}) {
  if (!isVisible) {
    return null;
  }

  if (
    shouldUseHiddenPositionField(accountKind, positions, selectedPositionId)
  ) {
    return <input type="hidden" name="positionId" value={positions[0]!.id} />;
  }

  return (
    <PortfolioPositionComboboxField
      ref={inputRef}
      accountKind={accountKind}
      alertId={alertId}
      ariaLabel={fieldCopy.fieldLabel}
      id={id}
      disabled={disabled}
      label={fieldCopy.fieldLabel}
      positions={positions}
      required
      selectedPositionId={selectedPositionId}
      showAlertDescription={showAlertDescription}
      onValueChange={onValueChange}
    />
  );
}

function MissingTransactionPositionNotice({
  accountKind,
  fieldCopy,
  isVisible,
}: {
  accountKind: PortfolioAccountKind;
  fieldCopy: AccountDetailSubjectCopy;
  isVisible: boolean;
}) {
  if (!isVisible) {
    return null;
  }

  return (
    <StatusAlert
      variant="warning"
      title={fieldCopy.emptyTitle}
      description={getMissingTransactionSubjectDescription(accountKind)}
      className="rounded-xl"
    />
  );
}

function PortfolioTransactionTradeFieldsSection({
  accountKind,
  alertId,
  disabled,
  feeAmount,
  feeAmountInputRef,
  formState,
  idPrefix,
  unitPrice,
  unitPriceInputRef,
  onFeeAmountChange,
  onUnitPriceChange,
}: {
  accountKind: PortfolioAccountKind;
  alertId: string;
  disabled: boolean;
  feeAmount: string;
  feeAmountInputRef: React.RefObject<HTMLInputElement | null>;
  formState: PortfolioTransactionDerivedState;
  idPrefix: string;
  unitPrice: string;
  unitPriceInputRef: React.RefObject<HTMLInputElement | null>;
  onFeeAmountChange: (value: string) => void;
  onUnitPriceChange: (value: string) => void;
}) {
  if (!formState.uiState.isTradeOperation) {
    return null;
  }

  return (
    <PortfolioTransactionTradeFields
      accountKind={accountKind}
      alertId={alertId}
      disabled={disabled}
      feeAmount={feeAmount}
      feeAmountMax={formState.feeAmountMax}
      feeAmountInputRef={feeAmountInputRef}
      showsUnitPriceInput={!formState.uiState.showsTradeAmountInput}
      positionCapabilities={formState.selectedPositionCapabilities}
      unitPrice={unitPrice}
      unitPriceInputRef={unitPriceInputRef}
      idPrefix={idPrefix}
      onFeeAmountChange={onFeeAmountChange}
      onUnitPriceChange={onUnitPriceChange}
    />
  );
}

function usePortfolioTransactionErrorFocus(
  state: PortfolioTransactionFormState,
  refs: {
    amount: React.RefObject<HTMLInputElement | null>;
    executedAt: React.RefObject<HTMLInputElement | null>;
    feeAmount: React.RefObject<HTMLInputElement | null>;
    positionId: React.RefObject<HTMLInputElement | null>;
    quantity: React.RefObject<HTMLInputElement | null>;
    unitPrice: React.RefObject<HTMLInputElement | null>;
  },
) {
  const { amount, executedAt, feeAmount, positionId, quantity, unitPrice } =
    refs;

  useEffect(() => {
    if (state.status === 'success') {
      return;
    }

    if (state.focusField === 'amount') {
      amount.current?.focus();
      return;
    }

    if (state.focusField === 'executedAt') {
      executedAt.current?.focus();
      return;
    }

    focusPortfolioTransactionField(state.focusField, {
      feeAmount,
      positionId,
      quantity,
      unitPrice,
    });
  }, [
    amount,
    executedAt,
    feeAmount,
    positionId,
    quantity,
    state.focusField,
    state.status,
    unitPrice,
  ]);
}

function usePortfolioTransactionFormValues(
  initialValues: PortfolioTransactionFormValues,
  defaultPositionId: string,
) {
  const [kind, setKind] = useState<PortfolioTransactionKind>(
    initialValues.kind,
  );
  const [executedAt, setExecutedAt] = useState(initialValues.executedAt);
  const [amount, setAmount] = useState(initialValues.amount);
  const [description, setDescription] = useState(initialValues.description);
  const [feeAmount, setFeeAmount] = useState(initialValues.feeAmount);
  const [quantity, setQuantity] = useState(initialValues.quantity);
  const [selectedPositionId, setSelectedPositionId] = useState(
    initialValues.positionId || defaultPositionId,
  );
  const [unitPrice, setUnitPrice] = useState(initialValues.unitPrice);

  return {
    resetAfterSuccess: () => {
      setKind(DEFAULT_PORTFOLIO_TRANSACTION_KIND);
      setAmount('');
      setDescription('');
      setFeeAmount('');
      setQuantity('');
      setSelectedPositionId(defaultPositionId);
      setUnitPrice('');
    },
    setters: {
      setAmount,
      setDescription,
      setExecutedAt,
      setFeeAmount,
      setKind,
      setQuantity,
      setSelectedPositionId,
      setUnitPrice,
    },
    values: {
      amount,
      description,
      executedAt,
      feeAmount,
      kind,
      quantity,
      selectedPositionId,
      unitPrice,
    },
  };
}

function getDefaultTransactionPositionId(
  accountKind: PortfolioAccountKind,
  positions: PortfolioPositionHoldingSummary[],
) {
  return isSingleBalancePortfolioAccountKind(accountKind) &&
    shouldUseHiddenPositionField(accountKind, positions, '')
    ? positions[0]!.id
    : '';
}

function shouldUseHiddenPositionField(
  accountKind: PortfolioAccountKind,
  positions: PortfolioPositionHoldingSummary[],
  selectedPositionId: string,
) {
  return (
    isSingleBalancePortfolioAccountKind(accountKind) &&
    positions.length === 1 &&
    (!selectedPositionId || selectedPositionId === positions[0]!.id)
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
    accountKind,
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
      {state.status === 'error' &&
      state.message &&
      !isBillingQuotaErrorMessage(state.message) ? (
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
          title="Support absent du suivi courant"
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

  return initialValues.positionLabel || 'un support qui n’est plus affiché';
}

function getAccountHistoryDateBoundaryError(
  value: string,
  accountOpenedAt: string | undefined,
  todayDateInputValue: string,
) {
  if (isDateInputBeforeMinimum(value, accountOpenedAt)) {
    return ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE;
  }

  if (isDateInputAfterMaximum(value, todayDateInputValue)) {
    return FUTURE_HISTORY_DATE_MESSAGE;
  }

  return null;
}
