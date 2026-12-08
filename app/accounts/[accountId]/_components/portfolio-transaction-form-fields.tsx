'use client';

/**
 * @fileoverview Field components and UI rules for the portfolio transaction form.
 */

import type { RefObject } from 'react';

import { CurrencyInput } from '@/components/ui/currency-input';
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
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_CORPORATE_ACTION_KIND_LABELS,
  PORTFOLIO_CORPORATE_ACTION_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import {
  getPortfolioAccountBehavior,
  requiresOpeningPositionValuationAmount,
  type PortfolioAccountPresentationFamily,
} from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioAccountTradeInputMode,
  PortfolioCorporateActionKind,
  PortfolioPositionAssetType,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';
import { MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH } from '@/lib/validation/portfolio-transactions';
import {
  getDefaultPortfolioAccountTradeInputMode,
  getPortfolioPositionCapabilities,
  type PortfolioPositionCapabilities,
} from '@/lib/portfolio/portfolio-position-capabilities';
import {
  getPortfolioTransactionKindDisplayLabel,
  isPortfolioPositionTransactionKindAllowedForAssetType,
} from '@/lib/portfolio/portfolio-position-transaction-rules';
import {
  getPortfolioAccountLevelTransactionKinds,
  getPortfolioPositionLinkedTransactionKinds,
} from '@/lib/portfolio/portfolio-transaction-kind-policy';

import { formatCurrency, formatQuantity } from './account-detail-formatters';
import { AccountFormField } from './account-detail-section-primitives';
import { PortfolioDateField } from './portfolio-date-field';
import type { PortfolioTransactionFormState } from './portfolio-transaction-form-state';

type PortfolioTransactionFieldCopy = {
  emptyHoldingWarningTitle: string;
  emptySellHoldingWarning: string;
  exceedsHoldingWarningTitle: string;
  feeLabel: string;
  formatExceedsWarning: (
    holdingLabel: string,
    formattedHolding: string,
  ) => string;
  groupLabel: string;
  holdingLabel: string;
  incomeAmountLabel: string;
  presentationFamily: PortfolioAccountPresentationFamily;
};

function getPortfolioTransactionFieldCopy(
  accountKind: PortfolioAccountKind,
): PortfolioTransactionFieldCopy {
  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'balance') {
    return {
      emptyHoldingWarningTitle: 'Solde non alimenté actuellement',
      emptySellHoldingWarning:
        "Ce solde n'est pas alimenté actuellement. Vérifiez les mouvements existants avant d'enregistrer un retrait.",
      exceedsHoldingWarningTitle: 'Retrait supérieur au solde suivi',
      feeLabel: 'Frais',
      formatExceedsWarning: (holdingLabel, formattedHolding) =>
        `Vous essayez de retirer plus que le ${holdingLabel} : ${formattedHolding}. Diminuez le retrait ou corrigez les mouvements enregistrés.`,
      groupLabel: 'Solde',
      holdingLabel: 'solde suivi',
      incomeAmountLabel: "Montant de l'intérêt",
      presentationFamily,
    };
  }

  if (presentationFamily === 'support') {
    return {
      emptyHoldingWarningTitle: 'Support non détenu actuellement',
      emptySellHoldingWarning:
        "Ce support n'a pas de montant investi actuellement. Vérifiez les opérations existantes avant d'enregistrer un arbitrage sortant ou un retrait.",
      exceedsHoldingWarningTitle: 'Sortie supérieure au support détenu',
      feeLabel: 'Frais',
      formatExceedsWarning: (holdingLabel, formattedHolding) =>
        `Vous essayez de sortir plus que le ${holdingLabel} : ${formattedHolding}. Diminuez l'opération ou corrigez les versements, arbitrages et sorties enregistrés.`,
      groupLabel: 'Support',
      holdingLabel: 'montant investi actuellement sur ce support',
      incomeAmountLabel: 'Montant distribué',
      presentationFamily,
    };
  }

  return {
    emptyHoldingWarningTitle: 'Support non détenu actuellement',
    emptySellHoldingWarning:
      "Ce support n'a pas de détention actuelle. Vérifiez les opérations existantes avant d'enregistrer une vente.",
    exceedsHoldingWarningTitle: 'Vente supérieure au support détenu',
    feeLabel: 'Frais',
    formatExceedsWarning: (holdingLabel, formattedHolding) =>
      `Vous essayez de vendre plus que la ${holdingLabel} sur ce support : ${formattedHolding}. Diminuez la vente ou corrigez d'abord les opérations d'achat et de vente enregistrées.`,
    groupLabel: 'Support',
    holdingLabel: '',
    incomeAmountLabel: 'Montant',
    presentationFamily,
  };
}

/**
 * Renders the transaction-kind selector using account and asset policies.
 *
 * @param props Field state and handlers for the operation kind selector.
 * @returns Accessible select for the allowed transaction kinds.
 */
export function OperationKindField({
  accountKind,
  corporateActionsEnabled = false,
  disabled,
  id,
  onCorporateActionKindChange,
  onValueChange,
  positionAssetType,
  value,
}: {
  accountKind: PortfolioAccountKind;
  corporateActionsEnabled?: boolean;
  disabled: boolean;
  id?: string;
  onCorporateActionKindChange?:
    | ((kind: PortfolioCorporateActionKind) => void)
    | undefined;
  onValueChange: (nextValue: PortfolioTransactionKind | null) => void;
  positionAssetType?: PortfolioPositionAssetType | null;
  value: PortfolioTransactionKind | PortfolioCorporateActionKind;
}) {
  const positionPortfolioTransactionKindOptions =
    getPortfolioPositionLinkedTransactionKinds(accountKind).filter(
      (option) =>
        !positionAssetType ||
        isPortfolioPositionTransactionKindAllowedForAssetType(
          positionAssetType,
          option,
        ),
    );
  const accountTransactionKindOptions =
    getPortfolioAccountLevelTransactionKinds(accountKind);

  return (
    <Select<string>
      value={value}
      onValueChange={(nextValue) => {
        if (
          nextValue === PORTFOLIO_CORPORATE_ACTION_KINDS.split ||
          nextValue === PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit
        ) {
          return;
        }
        onValueChange(nextValue as PortfolioTransactionKind | null);
      }}
    >
      <SelectTrigger
        id={id}
        aria-label="Type d’opération"
        className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
        size="lg"
        disabled={disabled}
      >
        <SelectValue placeholder="Sélectionnez un type">
          {value === PORTFOLIO_CORPORATE_ACTION_KINDS.split ||
          value === PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit
            ? PORTFOLIO_CORPORATE_ACTION_KIND_LABELS[value]
            : getPortfolioTransactionKindDisplayLabel(
                value,
                positionAssetType ?? null,
                accountKind,
              )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="rounded-xl border-border bg-card text-white">
        <SelectGroup>
          <SelectLabel>
            {getPortfolioTransactionFieldCopy(accountKind).groupLabel}
          </SelectLabel>
          {positionPortfolioTransactionKindOptions.map((option) => (
            <SelectItem key={option} value={option} size="lg">
              {getPortfolioTransactionKindDisplayLabel(
                option,
                positionAssetType ?? null,
                accountKind,
              )}
            </SelectItem>
          ))}
        </SelectGroup>
        {accountTransactionKindOptions.length > 0 ? (
          <>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Compte</SelectLabel>
              {accountTransactionKindOptions.map((option) => (
                <SelectItem key={option} value={option} size="lg">
                  {getPortfolioTransactionKindDisplayLabel(
                    option,
                    positionAssetType ?? null,
                    accountKind,
                  )}
                </SelectItem>
              ))}
            </SelectGroup>
          </>
        ) : null}
        {corporateActionsEnabled ? (
          <>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Opérations sur titres</SelectLabel>
              {Object.values(PORTFOLIO_CORPORATE_ACTION_KINDS).map((kind) => (
                <SelectItem
                  key={kind}
                  value={kind}
                  size="lg"
                  onClick={() => onCorporateActionKindChange?.(kind)}
                >
                  {PORTFOLIO_CORPORATE_ACTION_KIND_LABELS[kind]}
                </SelectItem>
              ))}
            </SelectGroup>
          </>
        ) : null}
      </SelectContent>
    </Select>
  );
}

/**
 * Renders the date and primary amount/quantity inputs for a transaction.
 *
 * @param props Field values, refs, and capability-derived input metadata.
 * @returns The primary transaction field grid.
 */
export function PortfolioTransactionPrimaryFields({
  accountKind,
  alertId,
  amount,
  amountInputRef,
  amountInvalid,
  buttonRef,
  dateError,
  dateMax,
  disabled,
  executedAt,
  kind,
  positionCapabilities,
  quantity,
  quantityInputRef,
  selectedPosition,
  showAlertDescription,
  showsAmountInput,
  showsQuantityInput,
  idPrefix,
  onAmountChange,
  onExecutedAtChange,
  onQuantityChange,
}: {
  accountKind: PortfolioAccountKind;
  alertId: string;
  amount: string;
  amountInputRef: RefObject<HTMLInputElement | null>;
  amountInvalid: boolean;
  buttonRef: RefObject<HTMLInputElement | null>;
  dateError?: string | null | undefined;
  dateMax: string;
  disabled: boolean;
  executedAt: string;
  kind: PortfolioTransactionKind;
  positionCapabilities: PortfolioPositionCapabilities;
  quantity: string;
  quantityInputRef: RefObject<HTMLInputElement | null>;
  selectedPosition: PortfolioPositionHoldingSummary | null;
  showAlertDescription: boolean;
  showsAmountInput: boolean;
  showsQuantityInput: boolean;
  idPrefix: string;
  onAmountChange: (value: string) => void;
  onExecutedAtChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
}) {
  const amountFieldId = `${idPrefix}-portfolio-transaction-amount`;
  const quantityFieldId = `${idPrefix}-portfolio-transaction-quantity`;
  const usesSplitAmountAndQuantityRow = showsAmountInput && showsQuantityInput;
  const fieldClassName = 'grid min-w-0 self-start gap-1.5 space-y-0';

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div
        className={usesSplitAmountAndQuantityRow ? 'sm:col-span-2' : 'contents'}
      >
        <PortfolioTransactionDateField
          alertId={alertId}
          buttonRef={buttonRef}
          dateError={dateError}
          dateMax={dateMax}
          disabled={disabled}
          executedAt={executedAt}
          onChange={onExecutedAtChange}
          showAlertDescription={showAlertDescription}
        />
      </div>

      {showsAmountInput ? (
        <AccountFormField
          className={fieldClassName}
          id={amountFieldId}
          label={getPortfolioTransactionAmountLabel(accountKind, kind)}
          required
        >
          <CurrencyInput
            ref={amountInputRef}
            id={amountFieldId}
            name="amount"
            min="0.01"
            max={getAmountInputMax(kind, selectedPosition)}
            step="0.01"
            placeholder={getAmountInputPlaceholder(
              kind,
              positionCapabilities,
              usesSplitAmountAndQuantityRow,
            )}
            required
            value={amount}
            onChange={(event) => onAmountChange(event.target.value)}
            aria-describedby={showAlertDescription ? alertId : undefined}
            aria-invalid={amountInvalid ? 'true' : undefined}
            disabled={disabled}
          />
        </AccountFormField>
      ) : null}

      {showsQuantityInput ? (
        <AccountFormField
          className={fieldClassName}
          id={quantityFieldId}
          label={positionCapabilities.holdingLabel}
          required
        >
          <Input
            ref={quantityInputRef}
            id={quantityFieldId}
            name="quantity"
            type="number"
            inputMode="decimal"
            min={getQuantityInputMin(positionCapabilities.tradeInputMode)}
            max={getQuantityInputMax(kind, selectedPosition)}
            step={positionCapabilities.inputStep}
            placeholder={positionCapabilities.inputPlaceholder}
            required
            value={quantity}
            onChange={(event) => onQuantityChange(event.target.value)}
            aria-describedby={showAlertDescription ? alertId : undefined}
            disabled={disabled}
          />
        </AccountFormField>
      ) : null}
    </div>
  );
}

/**
 * Renders the client-side warning shown before an invalid sell/withdrawal.
 *
 * @param props Warning descriptions derived from the selected holding.
 * @returns Warning alert, or null when no warning is needed.
 */
export function SellHoldingWarning({
  accountKind,
  emptyDescription,
  exceedsDescription,
}: {
  accountKind: PortfolioAccountKind;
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
      title={getSellHoldingWarningTitle(
        accountKind,
        Boolean(exceedsDescription),
      )}
      variant="warning"
    />
  );
}

/**
 * Renders trade-specific price and fee inputs.
 *
 * @param props Field values, refs, and input-mode flags for trade rows.
 * @returns Trade field grid.
 */
export function PortfolioTransactionTradeFields({
  accountKind,
  alertId,
  disabled,
  feeAmount,
  feeAmountMax,
  feeAmountInputRef,
  showsUnitPriceInput,
  positionCapabilities,
  unitPrice,
  unitPriceInputRef,
  idPrefix,
  onFeeAmountChange,
  onUnitPriceChange,
}: {
  accountKind: PortfolioAccountKind;
  alertId: string;
  disabled: boolean;
  feeAmount: string;
  feeAmountMax?: string | undefined;
  feeAmountInputRef: RefObject<HTMLInputElement | null>;
  showsUnitPriceInput: boolean;
  positionCapabilities: PortfolioPositionCapabilities;
  unitPrice: string;
  unitPriceInputRef: RefObject<HTMLInputElement | null>;
  idPrefix: string;
  onFeeAmountChange: (value: string) => void;
  onUnitPriceChange: (value: string) => void;
}) {
  const feeAmountFieldId = `${idPrefix}-portfolio-transaction-fee-amount`;
  const unitPriceFieldId = `${idPrefix}-portfolio-transaction-unit-price`;

  return (
    <div className={cn('grid gap-4', showsUnitPriceInput && 'sm:grid-cols-2')}>
      {showsUnitPriceInput ? (
        <AccountFormField
          id={unitPriceFieldId}
          label={positionCapabilities.priceLabel ?? 'Prix unitaire'}
          required
        >
          <CurrencyInput
            ref={unitPriceInputRef}
            id={unitPriceFieldId}
            name="unitPrice"
            min={getUnitPriceInputMin(positionCapabilities.tradeInputMode)}
            step={positionCapabilities.priceStep ?? '0.01'}
            placeholder={positionCapabilities.pricePlaceholder ?? '512.30'}
            required
            value={unitPrice}
            onChange={(event) => onUnitPriceChange(event.target.value)}
            aria-describedby={alertId}
            disabled={disabled}
          />
        </AccountFormField>
      ) : null}

      <AccountFormField
        id={feeAmountFieldId}
        label={getPortfolioTransactionFieldCopy(accountKind).feeLabel}
        optional
      >
        <CurrencyInput
          ref={feeAmountInputRef}
          id={feeAmountFieldId}
          name="feeAmount"
          min="0"
          max={feeAmountMax}
          step="0.01"
          placeholder="1.99"
          value={feeAmount}
          onChange={(event) => onFeeAmountChange(event.target.value)}
          aria-describedby={alertId}
          disabled={disabled}
        />
      </AccountFormField>
    </div>
  );
}

/**
 * Renders the optional transaction note/label field.
 *
 * @param props Description value and account-aware placeholder inputs.
 * @returns Description form field.
 */
export function PortfolioTransactionDescriptionField({
  accountKind,
  description,
  disabled,
  id,
  kind,
  positionAssetType,
  onDescriptionChange,
}: {
  accountKind: PortfolioAccountKind;
  description: string;
  disabled: boolean;
  id: string;
  kind: PortfolioTransactionKind;
  positionAssetType?: PortfolioPositionAssetType | null;
  onDescriptionChange: (value: string) => void;
}) {
  return (
    <AccountFormField
      id={id}
      label={getPortfolioTransactionDescriptionLabel(kind)}
      optional
    >
      <Input
        id={id}
        name="description"
        placeholder={getPortfolioTransactionDescriptionPlaceholder(
          accountKind,
          kind,
          positionAssetType ?? null,
        )}
        maxLength={MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH}
        value={description}
        onChange={(event) => onDescriptionChange(event.target.value)}
        disabled={disabled}
      />
    </AccountFormField>
  );
}

/**
 * Focuses the field requested by a transaction action state.
 *
 * @param field Stable focus target returned by the server action.
 * @param refs Input refs owned by the transaction form.
 */
export function focusPortfolioTransactionField(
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
  buttonRef: RefObject<HTMLInputElement | null>;
  dateError?: string | null | undefined;
  dateMax: string;
  disabled: boolean;
  executedAt: string;
  onChange: (nextValue: string) => void;
  showAlertDescription: boolean;
};

function PortfolioTransactionDateField({
  alertId,
  buttonRef,
  dateError,
  dateMax,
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
      error={dateError ?? undefined}
      hiddenInputName="executedAt"
      label="Date de l’opération"
      max={dateMax}
      value={executedAt}
      onChange={onChange}
    />
  );
}

function isTradePortfolioTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function getPortfolioTransactionAmountLabel(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
) {
  const copy = getPortfolioTransactionFieldCopy(accountKind);

  if (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening &&
    copy.presentationFamily === 'position'
  ) {
    if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
      return 'Valeur actuelle totale';
    }

    return 'Valeur actuelle de la ligne';
  }

  if (kind === PORTFOLIO_TRANSACTION_KINDS.dividend) {
    return copy.incomeAmountLabel;
  }

  if (
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell
  ) {
    return "Montant total de l'ordre";
  }

  return 'Montant';
}

function getAmountInputPlaceholder(
  kind: PortfolioTransactionKind,
  positionCapabilities: PortfolioPositionCapabilities,
  usesSplitAmountAndQuantityRow: boolean,
) {
  if (
    kind === PORTFOLIO_TRANSACTION_KINDS.cashDeposit ||
    kind === PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal
  ) {
    return '1000';
  }

  return usesSplitAmountAndQuantityRow
    ? positionCapabilities.valuationPlaceholder
    : positionCapabilities.inputPlaceholder;
}

function getSellHoldingWarningTitle(
  accountKind: PortfolioAccountKind,
  exceedsHolding: boolean,
) {
  const copy = getPortfolioTransactionFieldCopy(accountKind);

  return exceedsHolding
    ? copy.exceedsHoldingWarningTitle
    : copy.emptyHoldingWarningTitle;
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

/**
 * Derives visibility flags for transaction form fields.
 *
 * @param kind Selected transaction kind.
 * @param positionsCount Number of candidate linked positions.
 * @param tradeInputMode Quantity/amount mode for the selected position.
 * @returns Booleans used to render transaction form sections.
 */
export function getPortfolioTransactionUiState(
  accountKind: PortfolioAccountKind,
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
    isTradeOperation && usesTradeAmountInput(tradeInputMode);
  const showsOpeningAmountInput =
    isPositionOpeningOperation &&
    (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly ||
      requiresOpeningPositionValuationAmount(accountKind, tradeInputMode));
  const showsTradeQuantityInput =
    isTradeOperation &&
    tradeInputMode !== PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly;
  const showsOpeningQuantityInput =
    isPositionOpeningOperation &&
    tradeInputMode !== PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly;

  return {
    isPositionLinkedOperation,
    isTradeOperation,
    showsAmountInput:
      (!isTradeOperation && !isPositionOpeningOperation) ||
      showsTradeAmountInput ||
      showsOpeningAmountInput,
    showsQuantityInput: showsTradeQuantityInput || showsOpeningQuantityInput,
    showsMissingPositionNotice: shouldShowMissingPositionNotice(
      positionsCount,
      kind,
    ),
    showsTradeAmountInput,
  };
}

function usesTradeAmountInput(tradeInputMode: PortfolioAccountTradeInputMode) {
  return (
    tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity ||
    tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly ||
    tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity
  );
}

/**
 * Returns the default trade input mode for the account transaction form.
 *
 * @param accountKind Account wrapper selected in the form.
 * @returns Quantity or amount input mode.
 */
export function getPortfolioAccountTradeInputMode(
  accountKind: PortfolioAccountKind,
): PortfolioAccountTradeInputMode {
  return getDefaultPortfolioAccountTradeInputMode(accountKind);
}

/**
 * Resolves the capability policy for the currently selected transaction target.
 *
 * @param accountKind Account wrapper selected in the form.
 * @param selectedPosition Currently selected position, if any.
 * @param fallbackAssetType Persisted transaction asset type used by edit flows.
 * @returns Position capabilities controlling labels and input semantics.
 */
export function getPortfolioTransactionPositionCapabilities(
  accountKind: PortfolioAccountKind,
  selectedPosition: PortfolioPositionHoldingSummary | null,
  fallbackAssetType: PortfolioPositionAssetType | null = null,
): PortfolioPositionCapabilities {
  if (selectedPosition) {
    return getPortfolioPositionCapabilities(
      accountKind,
      selectedPosition.assetType,
    );
  }

  if (fallbackAssetType) {
    return getPortfolioPositionCapabilities(accountKind, fallbackAssetType);
  }

  return getDefaultPortfolioTransactionPositionCapabilities(accountKind);
}

function getDefaultPortfolioTransactionPositionCapabilities(
  accountKind: PortfolioAccountKind,
): PortfolioPositionCapabilities {
  const tradeInputMode = getDefaultPortfolioAccountTradeInputMode(accountKind);

  if (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly) {
    return getPortfolioPositionCapabilities(accountKind, 'FUND');
  }

  if (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity) {
    return getPortfolioPositionCapabilities(accountKind, 'CRYPTO');
  }

  return getPortfolioPositionCapabilities(accountKind, 'ETF');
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
    !isPositionDecreasingTransactionKind(kind) ||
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
    !isPositionDecreasingTransactionKind(kind) ||
    selectedPosition?.holdingMetric !== 'AMOUNT'
  ) {
    return undefined;
  }

  return selectedPosition.holdingValue;
}

/**
 * Builds the warning shown when a sell/withdrawal exceeds current holding.
 *
 * @param accountKind Account wrapper selected in the form.
 * @param kind Selected transaction kind.
 * @param sellValue Raw user-entered sell/withdrawal value.
 * @param selectedPosition Currently selected position, if any.
 * @returns User-facing warning description, or null.
 */
export function getSellExceedsHoldingWarning(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
  sellValue: string,
  selectedPosition: PortfolioPositionHoldingSummary | null,
) {
  if (
    !isPositionDecreasingTransactionKind(kind) ||
    !selectedPosition ||
    !sellValue ||
    !isNumericInputGreaterThan(sellValue, selectedPosition.holdingValue)
  ) {
    return null;
  }

  const holdingLabel = getSellHoldingLabel(accountKind, selectedPosition);
  const formattedHolding = formatPositionHoldingValue(selectedPosition);

  return getSellExceedsHoldingWarningDescription(
    accountKind,
    holdingLabel,
    formattedHolding,
  );
}

/**
 * Builds the warning shown when selling a currently empty position/support.
 *
 * @param accountKind Account wrapper selected in the form.
 * @param kind Selected transaction kind.
 * @param selectedPosition Currently selected position, if any.
 * @returns User-facing warning description, or null.
 */
export function getEmptySellHoldingWarning(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
  selectedPosition: PortfolioPositionHoldingSummary | null,
) {
  if (
    !isPositionDecreasingTransactionKind(kind) ||
    !selectedPosition ||
    Number(selectedPosition.holdingValue) !== 0
  ) {
    return null;
  }

  return getPortfolioTransactionFieldCopy(accountKind).emptySellHoldingWarning;
}

function getSellHoldingLabel(
  accountKind: PortfolioAccountKind,
  selectedPosition: PortfolioPositionHoldingSummary,
) {
  const copy = getPortfolioTransactionFieldCopy(accountKind);

  if (copy.presentationFamily !== 'position') {
    return copy.holdingLabel;
  }

  return selectedPosition.holdingMetric === 'AMOUNT'
    ? 'montant actuellement détenu'
    : 'quantité actuellement détenue';
}

function getSellExceedsHoldingWarningDescription(
  accountKind: PortfolioAccountKind,
  holdingLabel: string,
  formattedHolding: string,
) {
  return getPortfolioTransactionFieldCopy(accountKind).formatExceedsWarning(
    holdingLabel,
    formattedHolding,
  );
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

function getUnitPriceInputMin(mode: PortfolioAccountTradeInputMode) {
  return mode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity
    ? '0.00000001'
    : '0.01';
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
  positionAssetType: PortfolioPositionAssetType | null,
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
      return getIncomePlaceholder(positionAssetType);
    case PORTFOLIO_TRANSACTION_KINDS.buy:
      return getBuyPlaceholder(accountKind);
    case PORTFOLIO_TRANSACTION_KINDS.sell:
      return getSellPlaceholder(accountKind);
    case PORTFOLIO_TRANSACTION_KINDS.arbitrageIn:
      return 'Arbitrage entrant depuis un autre support...';
    case PORTFOLIO_TRANSACTION_KINDS.arbitrageOut:
      return 'Arbitrage sortant vers un autre support...';
  }
}

function isPositionDecreasingTransactionKind(kind: PortfolioTransactionKind) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function getIncomePlaceholder(
  positionAssetType: PortfolioPositionAssetType | null,
) {
  if (positionAssetType === 'BOND') {
    return 'Coupon obligataire OAT, intérêt annuel...';
  }

  if (positionAssetType === 'SCPI') {
    return 'Revenu trimestriel de SCPI, acompte sur distribution...';
  }

  if (
    positionAssetType === 'FUND' ||
    positionAssetType === 'OPCVM' ||
    positionAssetType === 'SICAV' ||
    positionAssetType === 'FCP' ||
    positionAssetType === 'EURO_FUND'
  ) {
    return 'Distribution du support, revenu versé...';
  }

  return 'Dividende Air Liquide, revenu de support...';
}

function getPositionOpeningPlaceholder(accountKind: PortfolioAccountKind) {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return 'Versement initial du compte à terme...';
  }

  if (
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'balance'
  ) {
    return 'Solde initial avant le début du suivi...';
  }

  if (accountKind === 'LIFE_INSURANCE') {
    return 'Position initiale du support avant le début du suivi...';
  }

  if (accountKind === 'CRYPTO') {
    return 'Position initiale du support avant le début du suivi...';
  }

  return 'Position initiale de la ligne avant le début du suivi...';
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

  return 'Ordre de vente, allègement de support...';
}
