'use client';

/**
 * @fileoverview Dialog and form for creating one support-to-support arbitrage.
 */

import { ArrowLeftRight } from 'lucide-react';
import {
  useActionState,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { CurrencyInput } from '@/components/ui/currency-input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DialogFormHeader,
  SecondaryDialogTrigger,
} from '@/components/ui/dialog-form';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { StatusAlert } from '@/components/ui/status-alert';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { isPortfolioArbitrageAllowedForAccountKind } from '@/lib/portfolio/portfolio-transaction-kind-policy';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import { AccountDialogFormActions } from './account-detail-section-primitives';
import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';
import { useBillingQuotaDialogState } from '../../use-billing-quota-dialog-state';
import {
  getEmptySellHoldingWarning,
  getSellExceedsHoldingWarning,
  SellHoldingWarning,
} from './portfolio-transaction-form-fields';
import {
  getTodayDateInputValue,
  isDateInputAfterMaximum,
  isDateInputBeforeMinimum,
  PortfolioDateField,
} from './portfolio-date-field';
import { PortfolioPositionComboboxField } from './portfolio-position-combobox-field';
import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';
import { createPortfolioArbitrageAction } from '../_actions/transaction-actions';
import { useAccountDetailMutationDialog } from '../_hooks/use-account-detail-mutation-dialog';

export type AddPortfolioArbitrageDialogProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  currentPlan?: BillingPlan;
  onTransactionsCreated?:
    | ((transactions: readonly PortfolioTransactionSummary[]) => void)
    | undefined;
  positions: PortfolioPositionHoldingSummary[];
  triggerClassName?: string | undefined;
  transactionLimitReached?: boolean;
};

const INITIAL_PORTFOLIO_ARBITRAGE_FORM_STATE: PortfolioTransactionFormState = {
  amountError: null,
  focusField: null,
  message: null,
  status: 'idle',
};
const ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE =
  'La date ne peut pas être antérieure à l’ouverture du compte.';
const FUTURE_HISTORY_DATE_MESSAGE = 'La date ne peut pas être dans le futur.';

/**
 * Renders the arbitrage dialog trigger when the account wrapper supports it.
 */
export function AddPortfolioArbitrageDialog({
  accountId,
  accountKind,
  accountOpenedAt,
  currentPlan = BILLING_PLANS.free,
  onTransactionsCreated,
  positions,
  triggerClassName,
  transactionLimitReached = false,
}: AddPortfolioArbitrageDialogProps) {
  const { closeAndRefresh, dialogOpen, setDialogOpen } =
    useAccountDetailMutationDialog({});
  const [formResetVersion, setFormResetVersion] = useState(0);
  const shouldResetFormOnNextOpenRef = useRef(false);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen && shouldResetFormOnNextOpenRef.current) {
      shouldResetFormOnNextOpenRef.current = false;
      setFormResetVersion((currentVersion) => currentVersion + 1);
    }

    setDialogOpen(nextOpen);
  }

  if (!isPortfolioArbitrageAllowedForAccountKind(accountKind)) {
    return null;
  }

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={handleOpenChange}
      disablePointerDismissal={!transactionLimitReached}
    >
      <SecondaryDialogTrigger className={triggerClassName}>
        <ArrowLeftRight aria-hidden="true" className="h-4 w-4" />
        <span>Ajouter un arbitrage</span>
      </SecondaryDialogTrigger>

      <DialogContent>
        {transactionLimitReached ? (
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="transactions"
          />
        ) : (
          <>
            <DialogFormHeader
              label="Arbitrage"
              title="Ajouter un arbitrage"
              description="Déplacez un montant d’un support source vers un support cible. L’app enregistrera les deux lignes d’opération ensemble."
            />

            <div className="mt-6">
              <AddPortfolioArbitrageForm
                key={formResetVersion}
                accountId={accountId}
                accountKind={accountKind}
                accountOpenedAt={accountOpenedAt}
                currentPlan={currentPlan}
                positions={positions}
                onCancel={() => setDialogOpen(false)}
                onSuccess={(state) => {
                  if (state.transactions) {
                    onTransactionsCreated?.(state.transactions);
                  }

                  shouldResetFormOnNextOpenRef.current = true;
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

function AddPortfolioArbitrageForm({
  accountId,
  accountKind,
  accountOpenedAt,
  currentPlan,
  onCancel,
  onSuccess,
  positions,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  currentPlan: BillingPlan;
  onCancel: () => void;
  onSuccess: (state: PortfolioTransactionFormState) => void;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const amountInputRef = useRef<HTMLInputElement>(null);
  const dateButtonRef = useRef<HTMLButtonElement>(null);
  const feeAmountInputRef = useRef<HTMLInputElement>(null);
  const sourcePositionInputRef = useRef<HTMLInputElement>(null);
  const targetPositionInputRef = useRef<HTMLInputElement>(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [executedAt, setExecutedAt] = useState(() => getTodayDateInputValue());
  const [feeAmount, setFeeAmount] = useState('');
  const [restoreVersion, setRestoreVersion] = useState(0);
  const [sourcePositionId, setSourcePositionId] = useState('');
  const [targetPositionId, setTargetPositionId] = useState('');
  const submittedValuesRef = useRef<ArbitrageFormValues | null>(null);
  const [state, formAction, pending] = useActionState(
    async (
      previousState: PortfolioTransactionFormState,
      formData: FormData,
    ): Promise<PortfolioTransactionFormState> => {
      submittedValuesRef.current = getArbitrageFormValues(formData);

      return createPortfolioArbitrageAction(previousState, formData);
    },
    INITIAL_PORTFOLIO_ARBITRAGE_FORM_STATE,
  );
  const quotaDialog = useBillingQuotaDialogState(state);
  const alertId = 'portfolio-arbitrage-form-alert';
  const sourcePosition =
    positions.find((position) => position.id === sourcePositionId) ?? null;
  const amountMax =
    sourcePosition?.holdingMetric === 'AMOUNT'
      ? sourcePosition.holdingValue
      : undefined;
  const amountWarning = getSellExceedsHoldingWarning(
    accountKind,
    PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
    amount,
    sourcePosition,
  );
  const emptySourceWarning = getEmptySellHoldingWarning(
    accountKind,
    PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
    sourcePosition,
  );
  const todayDateInputValue = getTodayDateInputValue();
  const dateBoundaryError = getPortfolioHistoryDateBoundaryError(
    executedAt,
    accountOpenedAt,
    todayDateInputValue,
  );

  useActionStateFeedback(state, {
    onSuccess: () => onSuccess(state),
  });

  const restoreFormValues = useCallback((values: ArbitrageFormValues) => {
    setAmount(values.amount);
    setDescription(values.description);
    setExecutedAt(values.executedAt);
    setFeeAmount(values.feeAmount);
    setSourcePositionId(values.sourcePositionId);
    setTargetPositionId(values.targetPositionId);
    setRestoreVersion((currentVersion) => currentVersion + 1);
  }, []);

  useLayoutEffect(() => {
    if (state.status === 'error' && submittedValuesRef.current) {
      const submittedValues = submittedValuesRef.current;
      submittedValuesRef.current = null;

      restoreFormValues(submittedValues);
    }
  }, [restoreFormValues, state.status]);

  useEffect(() => {
    if (state.focusField === 'amount') {
      amountInputRef.current?.focus();
      return;
    }

    if (state.focusField === 'executedAt') {
      dateButtonRef.current?.focus();
      return;
    }

    if (state.focusField === 'feeAmount') {
      feeAmountInputRef.current?.focus();
      return;
    }

    if (state.focusField === 'positionId') {
      sourcePositionInputRef.current?.focus();
    }
  }, [state.focusField]);

  return (
    <>
      <form
        key={restoreVersion}
        action={formAction}
        className="space-y-4"
        onReset={(event) => {
          event.preventDefault();

          if (submittedValuesRef.current) {
            restoreFormValues(submittedValuesRef.current);
            submittedValuesRef.current = null;
          }
        }}
        onSubmit={(event) => {
          submittedValuesRef.current = {
            amount,
            description,
            executedAt,
            feeAmount,
            sourcePositionId,
            targetPositionId,
          };
          quotaDialog.resetDismissal();

          if (!dateBoundaryError) {
            return;
          }

          event.preventDefault();
          dateButtonRef.current?.focus();
        }}
      >
        <input type="hidden" name="accountId" value={accountId} />
        <ArbitrageFormErrorAlert alertId={alertId} state={state} />

        <ArbitragePositionFields
          accountKind={accountKind}
          alertId={alertId}
          disabled={pending}
          positions={positions}
          sourcePositionId={sourcePositionId}
          sourcePositionInputRef={sourcePositionInputRef}
          targetPositionId={targetPositionId}
          targetPositionInputRef={targetPositionInputRef}
          showAlertDescription={Boolean(state.message)}
          onSourcePositionChange={setSourcePositionId}
          onTargetPositionChange={setTargetPositionId}
        />

        <ArbitragePrimaryFields
          alertId={alertId}
          amount={amount}
          amountInputRef={amountInputRef}
          amountInvalid={Boolean(state.amountError)}
          amountMax={amountMax}
          dateError={dateBoundaryError}
          dateMax={todayDateInputValue}
          dateButtonRef={dateButtonRef}
          disabled={pending}
          executedAt={executedAt}
          showAlertDescription={Boolean(state.message)}
          onAmountChange={setAmount}
          onExecutedAtChange={setExecutedAt}
        />

        <SellHoldingWarning
          accountKind={accountKind}
          emptyDescription={emptySourceWarning}
          exceedsDescription={amountWarning}
        />

        <ArbitrageSecondaryFields
          alertId={alertId}
          amount={amount}
          description={description}
          disabled={pending}
          feeAmount={feeAmount}
          feeAmountInputRef={feeAmountInputRef}
          showAlertDescription={Boolean(state.message)}
          onDescriptionChange={setDescription}
          onFeeAmountChange={setFeeAmount}
        />

        <AccountDialogFormActions
          disabled={Boolean(dateBoundaryError)}
          onCancel={onCancel}
          pending={pending}
          pendingLabel="Ajout…"
          submitLabel="Ajouter"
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

function ArbitrageFormErrorAlert({
  alertId,
  state,
}: {
  alertId: string;
  state: PortfolioTransactionFormState;
}) {
  if (
    state.status !== 'error' ||
    !state.message ||
    isBillingQuotaErrorMessage(state.message)
  ) {
    return null;
  }

  return (
    <StatusAlert
      id={alertId}
      className="rounded-xl !px-4 !py-4"
      variant="error"
      description={state.message}
    />
  );
}

function ArbitragePositionFields({
  accountKind,
  alertId,
  disabled,
  positions,
  sourcePositionId,
  sourcePositionInputRef,
  targetPositionId,
  targetPositionInputRef,
  showAlertDescription,
  onSourcePositionChange,
  onTargetPositionChange,
}: {
  accountKind: PortfolioAccountKind;
  alertId: string;
  disabled: boolean;
  positions: PortfolioPositionHoldingSummary[];
  sourcePositionId: string;
  sourcePositionInputRef: React.RefObject<HTMLInputElement | null>;
  targetPositionId: string;
  targetPositionInputRef: React.RefObject<HTMLInputElement | null>;
  showAlertDescription: boolean;
  onSourcePositionChange: (value: string) => void;
  onTargetPositionChange: (value: string) => void;
}) {
  return (
    <>
      <PortfolioPositionComboboxField
        ref={sourcePositionInputRef}
        accountKind={accountKind}
        alertId={alertId}
        ariaLabel="Support source"
        id="portfolio-arbitrage-source-position"
        disabled={disabled}
        label="Support source"
        name="sourcePositionId"
        positions={positions}
        required
        selectedPositionId={sourcePositionId}
        showAlertDescription={showAlertDescription}
        onValueChange={onSourcePositionChange}
      />

      <PortfolioPositionComboboxField
        ref={targetPositionInputRef}
        accountKind={accountKind}
        alertId={alertId}
        ariaLabel="Support cible"
        id="portfolio-arbitrage-target-position"
        disabled={disabled}
        label="Support cible"
        name="targetPositionId"
        positions={positions.filter(
          (position) => position.id !== sourcePositionId,
        )}
        required
        selectedPositionId={targetPositionId}
        showAlertDescription={showAlertDescription}
        onValueChange={onTargetPositionChange}
      />
    </>
  );
}

function ArbitragePrimaryFields({
  alertId,
  amount,
  amountInputRef,
  amountInvalid,
  amountMax,
  dateError,
  dateMax,
  dateButtonRef,
  disabled,
  executedAt,
  showAlertDescription,
  onAmountChange,
  onExecutedAtChange,
}: {
  alertId: string;
  amount: string;
  amountInputRef: React.RefObject<HTMLInputElement | null>;
  amountInvalid: boolean;
  amountMax: string | undefined;
  dateError: string | null;
  dateMax: string;
  dateButtonRef: React.RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  executedAt: string;
  showAlertDescription: boolean;
  onAmountChange: (value: string) => void;
  onExecutedAtChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <PortfolioDateField
        ariaLabel="Date de l’opération (requis)"
        buttonRef={dateButtonRef}
        describedBy={showAlertDescription ? alertId : undefined}
        disabled={disabled}
        error={dateError ?? undefined}
        hiddenInputName="executedAt"
        label="Date de l’opération"
        max={dateMax}
        value={executedAt}
        onChange={onExecutedAtChange}
      />

      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-arbitrage-amount" required>
          Montant arbitré
        </FormFieldLabel>
        <CurrencyInput
          ref={amountInputRef}
          id="portfolio-arbitrage-amount"
          name="amount"
          min="0.01"
          max={amountMax}
          step="0.01"
          required
          disabled={disabled}
          placeholder="1000"
          value={amount}
          onChange={(event) => onAmountChange(event.target.value)}
          aria-describedby={showAlertDescription ? alertId : undefined}
          aria-invalid={amountInvalid ? 'true' : undefined}
        />
      </div>
    </div>
  );
}

function ArbitrageSecondaryFields({
  alertId,
  amount,
  description,
  disabled,
  feeAmount,
  feeAmountInputRef,
  showAlertDescription,
  onDescriptionChange,
  onFeeAmountChange,
}: {
  alertId: string;
  amount: string;
  description: string;
  disabled: boolean;
  feeAmount: string;
  feeAmountInputRef: React.RefObject<HTMLInputElement | null>;
  showAlertDescription: boolean;
  onDescriptionChange: (value: string) => void;
  onFeeAmountChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-arbitrage-fee-amount">
          Frais
        </FormFieldLabel>
        <CurrencyInput
          ref={feeAmountInputRef}
          id="portfolio-arbitrage-fee-amount"
          name="feeAmount"
          min="0"
          max={getArbitrageFeeAmountMax(amount)}
          step="0.01"
          disabled={disabled}
          placeholder="5"
          value={feeAmount}
          onChange={(event) => onFeeAmountChange(event.target.value)}
          aria-describedby={showAlertDescription ? alertId : undefined}
        />
      </div>

      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-arbitrage-description">
          Note
        </FormFieldLabel>
        <Input
          id="portfolio-arbitrage-description"
          name="description"
          maxLength={160}
          disabled={disabled}
          placeholder="Réallocation vers support actions..."
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
        />
      </div>
    </div>
  );
}

type ArbitrageFormValues = {
  amount: string;
  description: string;
  executedAt: string;
  feeAmount: string;
  sourcePositionId: string;
  targetPositionId: string;
};

function getArbitrageFormValues(formData: FormData): ArbitrageFormValues {
  return {
    amount: getFormDataString(formData, 'amount'),
    description: getFormDataString(formData, 'description'),
    executedAt: getFormDataString(formData, 'executedAt'),
    feeAmount: getFormDataString(formData, 'feeAmount'),
    sourcePositionId: getFormDataString(formData, 'sourcePositionId'),
    targetPositionId: getFormDataString(formData, 'targetPositionId'),
  };
}

function getFormDataString(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === 'string' ? value : '';
}

function getArbitrageFeeAmountMax(amount: string) {
  const minorUnits = parseMoneyInputMinorUnits(amount);

  if (minorUnits === null || minorUnits <= 1) {
    return undefined;
  }

  return formatMoneyInputMinorUnits(minorUnits - 1);
}

function getPortfolioHistoryDateBoundaryError(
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

function parseMoneyInputMinorUnits(value: string) {
  const normalizedValue = value.trim().replace(',', '.');

  if (!/^\d+(?:\.\d{0,2})?$/.test(normalizedValue)) {
    return null;
  }

  const [integerPart = '0', decimalPart = ''] = normalizedValue.split('.');

  return Number(integerPart) * 100 + Number(decimalPart.padEnd(2, '0'));
}

function formatMoneyInputMinorUnits(minorUnits: number) {
  const euros = Math.floor(minorUnits / 100);
  const cents = String(minorUnits % 100).padStart(2, '0');

  return `${euros}.${cents}`;
}
