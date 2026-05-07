'use client';

/**
 * @fileoverview Shared portfolio-transaction form for account-level and
 * position-linked operations.
 */

import * as React from 'react';
import {
  type RefObject,
  useActionState,
  useEffect,
  useRef,
  useState,
} from 'react';

import { CurrencyInput } from '@/components/ui/currency-input';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  PORTFOLIO_ACCOUNT_KIND_POSITION_TRANSACTION_KINDS,
  PORTFOLIO_ACCOUNT_KIND_TRADE_INPUT_MODES,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_LABELS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioAccountTradeInputMode,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { cn } from '@/lib/utils';
import { MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH } from '@/lib/validation/portfolio-transactions';

import { PortfolioDateField } from './portfolio-date-field';
import { PortfolioPositionComboboxField } from './portfolio-position-combobox-field';
import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';
import { AccountDialogFormActions } from './account-detail-section-primitives';
import { formatCurrency, formatQuantity } from './account-detail-formatters';

const DEFAULT_PORTFOLIO_TRANSACTION_KIND = PORTFOLIO_TRANSACTION_KINDS.buy;

const INITIAL_PORTFOLIO_TRANSACTION_FORM_STATE: PortfolioTransactionFormState =
  {
    amountError: null,
    focusField: null,
    message: null,
    status: 'idle',
  };

const accountPortfolioTransactionKindOptions = [
  PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
  PORTFOLIO_TRANSACTION_KINDS.fee,
] as const satisfies readonly PortfolioTransactionKind[];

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
  const tradeInputMode = getPortfolioAccountTradeInputMode(accountKind);
  const selectedPosition =
    positions.find((position) => position.id === selectedPositionId) ?? null;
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
    tradeInputMode,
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
        quantityInputMode={tradeInputMode}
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
          accountKind={accountKind}
          alertId={alertId}
          disabled={pending}
          feeAmount={feeAmount}
          feeAmountInputRef={feeAmountInputRef}
          showsUnitPriceInput={!transactionUiState.showsTradeAmountInput}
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

function OperationKindField({
  accountKind,
  disabled,
  onValueChange,
  value,
}: {
  accountKind: PortfolioAccountKind;
  disabled: boolean;
  onValueChange: (nextValue: PortfolioTransactionKind | null) => void;
  value: PortfolioTransactionKind;
}) {
  const positionPortfolioTransactionKindOptions =
    PORTFOLIO_ACCOUNT_KIND_POSITION_TRANSACTION_KINDS[accountKind];

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label="Type d’opération"
        className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
        size="lg"
        disabled={disabled}
      >
        <SelectValue placeholder="Sélectionnez un type">
          {PORTFOLIO_TRANSACTION_KIND_LABELS[value]}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="rounded-xl border-border bg-card text-white">
        <SelectGroup>
          <SelectLabel>Position</SelectLabel>
          {positionPortfolioTransactionKindOptions.map((option) => (
            <SelectItem key={option} value={option} size="lg">
              {PORTFOLIO_TRANSACTION_KIND_LABELS[option]}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectLabel>Compte</SelectLabel>
          {accountPortfolioTransactionKindOptions.map((option) => (
            <SelectItem key={option} value={option} size="lg">
              {PORTFOLIO_TRANSACTION_KIND_LABELS[option]}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function PortfolioTransactionPrimaryFields({
  alertId,
  amount,
  amountInputRef,
  amountInvalid,
  buttonRef,
  disabled,
  executedAt,
  kind,
  quantityInputMode,
  quantity,
  quantityInputRef,
  selectedPosition,
  showAlertDescription,
  showsAmountInput,
  onAmountChange,
  onExecutedAtChange,
  onQuantityChange,
}: {
  alertId: string;
  amount: string;
  amountInputRef: RefObject<HTMLInputElement | null>;
  amountInvalid: boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  executedAt: string;
  kind: PortfolioTransactionKind;
  quantityInputMode: PortfolioAccountTradeInputMode;
  quantity: string;
  quantityInputRef: RefObject<HTMLInputElement | null>;
  selectedPosition: PortfolioPositionHoldingSummary | null;
  showAlertDescription: boolean;
  showsAmountInput: boolean;
  onAmountChange: (value: string) => void;
  onExecutedAtChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <PortfolioTransactionDateField
        alertId={alertId}
        buttonRef={buttonRef}
        disabled={disabled}
        executedAt={executedAt}
        onChange={onExecutedAtChange}
        showAlertDescription={showAlertDescription}
      />

      {showsAmountInput ? (
        <div className="space-y-2">
          <FormFieldLabel htmlFor="portfolio-transaction-amount" required>
            Montant
          </FormFieldLabel>
          <CurrencyInput
            ref={amountInputRef}
            id="portfolio-transaction-amount"
            name="amount"
            min="0.01"
            max={getAmountInputMax(kind, selectedPosition)}
            step="0.01"
            placeholder="500"
            required
            value={amount}
            onChange={(event) => onAmountChange(event.target.value)}
            aria-describedby={showAlertDescription ? alertId : undefined}
            aria-invalid={amountInvalid ? 'true' : undefined}
            disabled={disabled}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <FormFieldLabel htmlFor="portfolio-transaction-quantity" required>
            Quantité
          </FormFieldLabel>
          <Input
            ref={quantityInputRef}
            id="portfolio-transaction-quantity"
            name="quantity"
            type="number"
            inputMode="decimal"
            min={getQuantityInputMin(quantityInputMode)}
            max={getQuantityInputMax(kind, selectedPosition)}
            step={getQuantityInputStep(quantityInputMode)}
            placeholder={getQuantityInputPlaceholder(quantityInputMode)}
            required
            value={quantity}
            onChange={(event) => onQuantityChange(event.target.value)}
            aria-describedby={showAlertDescription ? alertId : undefined}
            disabled={disabled}
          />
        </div>
      )}
    </div>
  );
}

function SellHoldingWarning({
  emptyDescription,
  exceedsDescription,
}: {
  emptyDescription: string | null;
  exceedsDescription: string | null;
}) {
  const description = exceedsDescription ?? emptyDescription;

  if (!description) {
    return null;
  }

  return (
    <StatusAlert
      className="rounded-xl"
      description={description}
      title={
        exceedsDescription
          ? 'Vente supérieure à la position détenue'
          : 'Position non détenue actuellement'
      }
      variant="warning"
    />
  );
}

function PortfolioTransactionTradeFields({
  accountKind,
  alertId,
  disabled,
  feeAmount,
  feeAmountInputRef,
  showsUnitPriceInput,
  unitPrice,
  unitPriceInputRef,
  onFeeAmountChange,
  onUnitPriceChange,
}: {
  accountKind: PortfolioAccountKind;
  alertId: string;
  disabled: boolean;
  feeAmount: string;
  feeAmountInputRef: RefObject<HTMLInputElement | null>;
  showsUnitPriceInput: boolean;
  unitPrice: string;
  unitPriceInputRef: RefObject<HTMLInputElement | null>;
  onFeeAmountChange: (value: string) => void;
  onUnitPriceChange: (value: string) => void;
}) {
  const tradeInputMode = getPortfolioAccountTradeInputMode(accountKind);

  return (
    <div className={cn('grid gap-4', showsUnitPriceInput && 'sm:grid-cols-2')}>
      {showsUnitPriceInput ? (
        <div className="space-y-2">
          <FormFieldLabel htmlFor="portfolio-transaction-unit-price" required>
            Prix unitaire
          </FormFieldLabel>
          <CurrencyInput
            ref={unitPriceInputRef}
            id="portfolio-transaction-unit-price"
            name="unitPrice"
            min={getUnitPriceInputMin(tradeInputMode)}
            step={getUnitPriceInputStep(tradeInputMode)}
            placeholder={getUnitPriceInputPlaceholder(tradeInputMode)}
            required
            value={unitPrice}
            onChange={(event) => onUnitPriceChange(event.target.value)}
            aria-describedby={alertId}
            disabled={disabled}
          />
        </div>
      ) : null}

      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-transaction-fee-amount" optional>
          Frais
        </FormFieldLabel>
        <CurrencyInput
          ref={feeAmountInputRef}
          id="portfolio-transaction-fee-amount"
          name="feeAmount"
          min="0"
          step="0.01"
          placeholder="1.99"
          value={feeAmount}
          onChange={(event) => onFeeAmountChange(event.target.value)}
          aria-describedby={alertId}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

function PortfolioTransactionDescriptionField({
  accountKind,
  description,
  disabled,
  kind,
  onDescriptionChange,
}: {
  accountKind: PortfolioAccountKind;
  description: string;
  disabled: boolean;
  kind: PortfolioTransactionKind;
  onDescriptionChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor="portfolio-transaction-description" optional>
        {getPortfolioTransactionDescriptionLabel(kind)}
      </FormFieldLabel>
      <Input
        id="portfolio-transaction-description"
        name="description"
        placeholder={getPortfolioTransactionDescriptionPlaceholder(
          accountKind,
          kind,
        )}
        maxLength={MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH}
        value={description}
        onChange={(event) => onDescriptionChange(event.target.value)}
        disabled={disabled}
      />
    </div>
  );
}

function focusPortfolioTransactionField(
  field: PortfolioTransactionFormState['focusField'],
  refs: {
    feeAmount: RefObject<HTMLInputElement | null>;
    positionId: RefObject<HTMLInputElement | null>;
    quantity: RefObject<HTMLInputElement | null>;
    unitPrice: RefObject<HTMLInputElement | null>;
  },
) {
  switch (field) {
    case null:
    case 'amount':
    case 'executedAt':
      return;
    case 'feeAmount':
      refs.feeAmount.current?.focus();
      return;
    case 'positionId':
      refs.positionId.current?.focus();
      return;
    case 'quantity':
      refs.quantity.current?.focus();
      return;
    case 'unitPrice':
      refs.unitPrice.current?.focus();
      return;
  }
}

type PortfolioTransactionDateFieldProps = {
  alertId: string;
  buttonRef: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  executedAt: string;
  onChange: (nextValue: string) => void;
  showAlertDescription: boolean;
};

function PortfolioTransactionDateField({
  alertId,
  buttonRef,
  disabled,
  executedAt,
  onChange,
  showAlertDescription,
}: PortfolioTransactionDateFieldProps) {
  return (
    <PortfolioDateField
      ariaLabel="Date de l’opération (requis)"
      buttonRef={buttonRef}
      describedBy={showAlertDescription ? alertId : undefined}
      disabled={disabled}
      hiddenInputName="executedAt"
      label="Date de l’opération"
      value={executedAt}
      onChange={onChange}
    />
  );
}

function isTradePortfolioTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell
  );
}

function isPositionAmountPortfolioTransactionKind(
  kind: PortfolioTransactionKind,
) {
  return kind === PORTFOLIO_TRANSACTION_KINDS.dividend;
}

function shouldShowMissingPositionNotice(
  positionsCount: number,
  kind: PortfolioTransactionKind,
) {
  return (
    positionsCount === 0 &&
    (kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
      isTradePortfolioTransactionKind(kind) ||
      isPositionAmountPortfolioTransactionKind(kind))
  );
}

function getPortfolioTransactionUiState(
  kind: PortfolioTransactionKind,
  positionsCount: number,
  tradeInputMode: PortfolioAccountTradeInputMode,
) {
  const isTradeOperation = isTradePortfolioTransactionKind(kind);
  const isPositionOpeningOperation =
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening;
  const isPositionAmountOperation =
    isPositionAmountPortfolioTransactionKind(kind);
  const isPositionLinkedOperation =
    isPositionOpeningOperation || isTradeOperation || isPositionAmountOperation;
  const showsTradeAmountInput =
    isTradeOperation &&
    tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly;
  const showsOpeningAmountInput =
    isPositionOpeningOperation &&
    tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly;

  return {
    isPositionLinkedOperation,
    isTradeOperation,
    showsAmountInput:
      (!isTradeOperation && !isPositionOpeningOperation) ||
      showsTradeAmountInput ||
      showsOpeningAmountInput,
    showsMissingPositionNotice: shouldShowMissingPositionNotice(
      positionsCount,
      kind,
    ),
    showsTradeAmountInput,
  };
}

function getPortfolioAccountTradeInputMode(
  accountKind: PortfolioAccountKind,
): PortfolioAccountTradeInputMode {
  return PORTFOLIO_ACCOUNT_KIND_TRADE_INPUT_MODES[accountKind];
}

function getQuantityInputMin(mode: PortfolioAccountTradeInputMode) {
  return mode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity
    ? '1'
    : '0.00000001';
}

function getQuantityInputMax(
  kind: PortfolioTransactionKind,
  selectedPosition: PortfolioPositionHoldingSummary | null,
) {
  if (
    kind !== PORTFOLIO_TRANSACTION_KINDS.sell ||
    selectedPosition?.holdingMetric !== 'QUANTITY'
  ) {
    return undefined;
  }

  return selectedPosition.holdingValue;
}

function getAmountInputMax(
  kind: PortfolioTransactionKind,
  selectedPosition: PortfolioPositionHoldingSummary | null,
) {
  if (
    kind !== PORTFOLIO_TRANSACTION_KINDS.sell ||
    selectedPosition?.holdingMetric !== 'AMOUNT'
  ) {
    return undefined;
  }

  return selectedPosition.holdingValue;
}

function getSellExceedsHoldingWarning(
  kind: PortfolioTransactionKind,
  sellValue: string,
  selectedPosition: PortfolioPositionHoldingSummary | null,
) {
  if (
    kind !== PORTFOLIO_TRANSACTION_KINDS.sell ||
    !selectedPosition ||
    !sellValue ||
    !isNumericInputGreaterThan(sellValue, selectedPosition.holdingValue)
  ) {
    return null;
  }

  const holdingLabel =
    selectedPosition.holdingMetric === 'AMOUNT'
      ? 'montant actuellement détenu'
      : 'quantité actuellement détenue';
  const formattedHolding = formatPositionHoldingValue(selectedPosition);

  return `Vous essayez de vendre plus que la ${holdingLabel} sur cette position : ${formattedHolding}. Diminuez la vente ou corrigez d'abord les opérations d'achat et de vente enregistrées.`;
}

function getEmptySellHoldingWarning(
  kind: PortfolioTransactionKind,
  selectedPosition: PortfolioPositionHoldingSummary | null,
) {
  if (
    kind !== PORTFOLIO_TRANSACTION_KINDS.sell ||
    !selectedPosition ||
    Number(selectedPosition.holdingValue) !== 0
  ) {
    return null;
  }

  return "Cette position n'a pas de détention actuelle. Vérifiez les opérations existantes avant d'enregistrer une vente.";
}

function formatPositionHoldingValue(position: PortfolioPositionHoldingSummary) {
  return position.holdingMetric === 'AMOUNT'
    ? formatCurrency(position.holdingValue, 'EUR')
    : formatQuantity(position.holdingValue);
}

function isNumericInputGreaterThan(value: string, comparedValue: string) {
  const normalizedValue = Number(value.replace(',', '.'));
  const normalizedComparedValue = Number(comparedValue.replace(',', '.'));

  return (
    Number.isFinite(normalizedValue) &&
    Number.isFinite(normalizedComparedValue) &&
    normalizedValue > normalizedComparedValue
  );
}

function getQuantityInputStep(mode: PortfolioAccountTradeInputMode) {
  return mode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity
    ? '1'
    : 'any';
}

function getQuantityInputPlaceholder(mode: PortfolioAccountTradeInputMode) {
  return mode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity
    ? '2'
    : '0.025';
}

function getUnitPriceInputMin(mode: PortfolioAccountTradeInputMode) {
  return mode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity
    ? '0.00000001'
    : '0.01';
}

function getUnitPriceInputStep(mode: PortfolioAccountTradeInputMode) {
  return mode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity
    ? 'any'
    : '0.01';
}

function getUnitPriceInputPlaceholder(mode: PortfolioAccountTradeInputMode) {
  return mode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity
    ? '84250.125'
    : '512.30';
}

function getPortfolioTransactionDescriptionLabel(
  kind: PortfolioTransactionKind,
) {
  return isTradePortfolioTransactionKind(kind) ||
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening
    ? 'Note'
    : 'Libellé';
}

function getPortfolioTransactionDescriptionPlaceholder(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
) {
  switch (kind) {
    case PORTFOLIO_TRANSACTION_KINDS.positionOpening:
      return getPositionOpeningPlaceholder(accountKind);
    case PORTFOLIO_TRANSACTION_KINDS.cashDeposit:
      return 'Virement entrant, transfert depuis votre compte courant...';
    case PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal:
      return 'Retrait vers votre compte bancaire, arbitrage sortant...';
    case PORTFOLIO_TRANSACTION_KINDS.fee:
      return "Frais de tenue, commission d'ordre, frais de gestion...";
    case PORTFOLIO_TRANSACTION_KINDS.dividend:
      return 'Dividende Air Liquide, coupon obligataire...';
    case PORTFOLIO_TRANSACTION_KINDS.buy:
      return getBuyPlaceholder(accountKind);
    case PORTFOLIO_TRANSACTION_KINDS.sell:
      return getSellPlaceholder(accountKind);
  }
}

function getPositionOpeningPlaceholder(accountKind: PortfolioAccountKind) {
  if (accountKind === 'LIFE_INSURANCE') {
    return 'Support déjà détenu avant le début du suivi...';
  }

  if (accountKind === 'CRYPTO') {
    return 'Position déjà détenue avant le début du suivi...';
  }

  return 'Ligne déjà détenue avant le début du suivi...';
}

function getBuyPlaceholder(accountKind: PortfolioAccountKind) {
  if (accountKind === 'LIFE_INSURANCE') {
    return 'Versement sur fonds euros, investissement sur une UC...';
  }

  if (accountKind === 'CRYPTO') {
    return 'Achat au comptant, renforcement progressif...';
  }

  return 'Ordre PEA, ordre CTO, renforcement mensuel...';
}

function getSellPlaceholder(accountKind: PortfolioAccountKind) {
  if (accountKind === 'LIFE_INSURANCE') {
    return 'Rachat partiel, arbitrage sortant, désinvestissement...';
  }

  if (accountKind === 'CRYPTO') {
    return 'Vente au comptant, prise de profit...';
  }

  return 'Ordre de vente, allègement de position...';
}
