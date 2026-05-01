'use client';

/**
 * @fileoverview Shared portfolio-transaction form for account-level and
 * position-linked operations.
 */

import * as React from 'react';
import { format } from 'date-fns';
import { CalendarDays, ChevronDown } from 'lucide-react';
import {
  type RefObject,
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxSearchIcon,
  ComboboxTrigger,
} from '@/components/ui/combobox';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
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
  PORTFOLIO_POSITION_ASSET_TYPE_LABELS,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_LABELS,
} from '@/lib/constants/portfolio';
import { appFormControlClassName } from '@/lib/styles/form-controls';
import type {
  PortfolioAccountKind,
  PortfolioAccountTradeInputMode,
  PortfolioPositionSummary,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';
import { MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH } from '@/lib/validation/portfolio-transactions';

import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';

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
  positions: PortfolioPositionSummary[];
  onCancel?: () => void;
  onSuccess?: () => void;
  pendingLabel?: string;
  submitLabel?: string;
  successMode?: 'close' | 'reset';
};

type PositionComboboxOption = {
  description: string;
  id: string;
  label: string;
  searchText: string;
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
  const lastHandledSuccessMessageRef = useRef<string | null>(null);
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

  const positionOptions = useMemo<PositionComboboxOption[]>(
    () =>
      positions.map((position) => ({
        description: formatPositionSummary(position),
        id: position.id,
        label: position.label,
        searchText: [
          position.label,
          position.symbol,
          position.isin,
          PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType],
        ]
          .filter(Boolean)
          .join(' '),
      })),
    [positions],
  );

  const selectedPosition = useMemo(
    () =>
      positionOptions.find((position) => position.id === selectedPositionId) ??
      null,
    [positionOptions, selectedPositionId],
  );

  useEffect(() => {
    if (state.status === 'success' && state.message) {
      if (lastHandledSuccessMessageRef.current === state.message) {
        return;
      }

      lastHandledSuccessMessageRef.current = state.message;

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

      toast.success(state.message);
      onSuccess?.();
      return;
    }

    if (state.status !== 'success') {
      lastHandledSuccessMessageRef.current = null;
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
  }, [onSuccess, state.focusField, state.message, state.status, successMode]);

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
        quantityInputMode={tradeInputMode}
        quantity={quantity}
        quantityInputRef={quantityInputRef}
        showAlertDescription={Boolean(state.message)}
        showsAmountInput={transactionUiState.showsAmountInput}
        onAmountChange={setAmount}
        onExecutedAtChange={setExecutedAt}
        onQuantityChange={setQuantity}
      />

      {transactionUiState.isPositionLinkedOperation && (
        <PositionComboboxField
          ref={positionInputRef}
          alertId={alertId}
          disabled={pending}
          positions={positionOptions}
          selectedPosition={selectedPosition}
          showAlertDescription={Boolean(state.message)}
          onValueChange={(position) =>
            setSelectedPositionId(position?.id ?? '')
          }
        />
      )}

      {transactionUiState.showsMissingPositionNotice ? (
        <StatusAlert
          variant="notice"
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

      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-11 rounded-xl border-border bg-transparent px-4 text-zinc-200 hover:border-app-border-hover hover:bg-muted hover:text-white"
            onClick={onCancel}
            disabled={pending}
          >
            Annuler
          </Button>
        ) : null}

        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="h-11 rounded-xl bg-white text-zinc-950 hover:bg-[#e3e7ec] focus-visible:ring-white/20"
        >
          {pending ? (
            <>
              <LoadingSpinner className="text-zinc-700" />
              <span>{pendingLabel}</span>
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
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
  quantityInputMode,
  quantity,
  quantityInputRef,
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
  quantityInputMode: PortfolioAccountTradeInputMode;
  quantity: string;
  quantityInputRef: RefObject<HTMLInputElement | null>;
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
          <Input
            ref={amountInputRef}
            id="portfolio-transaction-amount"
            name="amount"
            type="number"
            inputMode="decimal"
            min="0.01"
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

const PositionComboboxField = React.forwardRef<
  HTMLInputElement,
  {
    alertId: string;
    disabled: boolean;
    positions: PositionComboboxOption[];
    selectedPosition: PositionComboboxOption | null;
    showAlertDescription: boolean;
    onValueChange: (value: PositionComboboxOption | null) => void;
  }
>(function PositionComboboxField(
  {
    alertId,
    disabled,
    positions,
    selectedPosition,
    showAlertDescription,
    onValueChange,
  },
  ref,
) {
  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor="portfolio-transaction-position" required>
        Position concernée
      </FormFieldLabel>

      <Combobox
        name="positionId"
        items={positions}
        value={selectedPosition}
        onValueChange={onValueChange}
        itemToStringLabel={(item) => item.label}
        itemToStringValue={(item) => item.id}
      >
        <ComboboxInputGroup>
          <ComboboxSearchIcon />
          <ComboboxInput
            ref={ref}
            id="portfolio-transaction-position"
            aria-label="Position concernée"
            placeholder={
              positions.length > 0
                ? 'Rechercher une position'
                : 'Créez d’abord une position'
            }
            disabled={disabled || positions.length === 0}
            aria-describedby={showAlertDescription ? alertId : undefined}
            className="border-0 bg-transparent py-0 pr-10 pl-9 shadow-none focus-visible:border-0 focus-visible:ring-0"
          />
          <ComboboxTrigger className="absolute right-1.5 top-1/2 -translate-y-1/2">
            <ChevronDown className="h-4 w-4" />
          </ComboboxTrigger>
        </ComboboxInputGroup>

        <ComboboxContent>
          <ComboboxEmpty>
            {positions.length > 0
              ? 'Aucune position trouvée'
              : 'Aucune position disponible'}
          </ComboboxEmpty>
          <ComboboxList>
            {(position: PositionComboboxOption) => (
              <ComboboxItem key={position.id} value={position}>
                <ComboboxItemIndicator />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {position.label}
                  </span>
                  <span
                    data-slot="combobox-item-secondary"
                    className="mt-0.5 block truncate text-xs text-muted-foreground"
                  >
                    {position.description}
                  </span>
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>

      {selectedPosition ? (
        <p className="text-sm text-muted-foreground">
          {selectedPosition.description}
        </p>
      ) : null}
    </div>
  );
});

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
          <Input
            ref={unitPriceInputRef}
            id="portfolio-transaction-unit-price"
            name="unitPrice"
            type="number"
            inputMode="decimal"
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
        <Input
          ref={feeAmountInputRef}
          id="portfolio-transaction-fee-amount"
          name="feeAmount"
          type="number"
          inputMode="decimal"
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
  const selectedDate = getDateFromInputValue(executedAt);
  const [isOpen, setIsOpen] = useState(false);
  const [displayMonth, setDisplayMonth] = useState<Date>(
    () => selectedDate ?? new Date(),
  );
  const today = new Date();
  const startMonth = new Date(today.getFullYear() - 30, 0, 1);
  const endMonth = new Date(today.getFullYear() + 1, 11, 1);

  return (
    <div className="space-y-2">
      <FormFieldLabel required>Date de l’opération</FormFieldLabel>
      <input type="hidden" name="executedAt" value={executedAt} />
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger
          render={
            <Button
              ref={buttonRef}
              type="button"
              variant="outline"
              size="lg"
              className={cn(
                appFormControlClassName,
                'h-11 w-full justify-between rounded-xl px-3.5 text-left font-normal hover:bg-app-fill-hover',
                !selectedDate && 'text-app-text-subtle',
              )}
              aria-label="Date de l’opération (requis)"
              aria-describedby={showAlertDescription ? alertId : undefined}
              disabled={disabled}
            >
              <span>
                {selectedDate
                  ? format(selectedDate, 'dd/MM/yyyy')
                  : 'Sélectionnez une date'}
              </span>
              <CalendarDays
                aria-hidden="true"
                className="h-4 w-4 text-app-text-subtle"
              />
            </Button>
          }
        />
        <PopoverContent
          align="start"
          className="w-auto overflow-hidden rounded-xl border-border bg-card p-0"
        >
          <Calendar
            mode="single"
            selected={selectedDate ?? undefined}
            month={displayMonth}
            onMonthChange={setDisplayMonth}
            startMonth={startMonth}
            endMonth={endMonth}
            onSelect={(date) => {
              if (!date) {
                return;
              }

              onChange(formatDateInputValue(date));
              setDisplayMonth(date);
              setIsOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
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

function formatPositionSummary(position: PortfolioPositionSummary) {
  return [
    PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType],
    position.symbol,
    position.isin,
  ]
    .filter(Boolean)
    .join(' · ');
}

function getDateFromInputValue(value: string) {
  if (!value) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(year, month - 1, day);
}

function formatDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}
