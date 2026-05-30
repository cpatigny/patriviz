'use client';

/**
 * @fileoverview Shared form used to add one dated batch of manual valuation
 * snapshots across several positions.
 */

import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { StatusAlert } from '@/components/ui/status-alert';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';

import {
  getTodayDateInputValue,
  isDateInputBeforeMinimum,
  PortfolioDateField,
} from './portfolio-date-field';
import { BillingQuotaUpgradeDialogContent } from '../../billing-quota-upgrade-dialog-content';
import { AccountDialogFormActions } from './account-detail-section-primitives';
import { PortfolioValuationPositionFields } from './portfolio-valuation-position-fields';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';

const INITIAL_PORTFOLIO_VALUATION_FORM_STATE: PortfolioValuationFormState = {
  focusField: null,
  message: null,
  status: 'idle',
  valueError: null,
};
const ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE =
  'La date ne peut pas être antérieure à l’ouverture du compte.';

type PortfolioValuationFormValues = {
  accountId: string;
  valuedAt: string;
};

type AddPortfolioValuationFormProps = {
  action: (
    state: PortfolioValuationFormState,
    formData: FormData,
  ) => Promise<PortfolioValuationFormState>;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  currentPlan?: BillingPlan;
  initialValues: PortfolioValuationFormValues;
  onCancel?: () => void;
  onSuccess?: (state: PortfolioValuationFormState) => void;
  positions: PortfolioPositionHoldingSummary[];
};

/**
 * Shared manual valuation snapshot form.
 */
export function AddPortfolioValuationForm({
  action,
  accountKind,
  accountOpenedAt,
  currentPlan = BILLING_PLANS.free,
  initialValues,
  onCancel,
  onSuccess,
  positions,
}: AddPortfolioValuationFormProps) {
  const dateButtonRef = useRef<HTMLButtonElement>(null);
  const valueInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [valuedAt, setValuedAt] = useState(
    () => initialValues.valuedAt || getTodayDateInputValue(),
  );
  const [valuesByPositionId, setValuesByPositionId] = useState<
    Record<string, string>
  >({});
  const [upgradeDialogOpen, setUpgradeDialogOpen] = useState(false);
  const handleFormAction = useCallback(
    async (
      previousState: PortfolioValuationFormState,
      formData: FormData,
    ): Promise<PortfolioValuationFormState> => {
      const nextState = await action(previousState, formData);

      if (
        nextState.status === 'error' &&
        isBillingQuotaErrorMessage(nextState.message)
      ) {
        setUpgradeDialogOpen(true);
      }

      return nextState;
    },
    [action],
  );
  const [state, formAction, pending] = useActionState(
    handleFormAction,
    INITIAL_PORTFOLIO_VALUATION_FORM_STATE,
  );
  const dateBoundaryError = isDateInputBeforeMinimum(valuedAt, accountOpenedAt)
    ? ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE
    : null;
  useActionStateFeedback(state, {
    onSuccess: () => {
      setValuesByPositionId({});
      onSuccess?.(state);
    },
  });

  useEffect(() => {
    if (state.status === 'success') {
      return;
    }

    if (state.focusField === 'valuedAt') {
      dateButtonRef.current?.focus();
      return;
    }

    if (state.focusField === 'value') {
      valueInputRefs.current.find(Boolean)?.focus();
    }
  }, [state.focusField, state.status]);

  return (
    <>
      <form
        action={formAction}
        className="space-y-4"
        onSubmit={(event) => {
          if (!dateBoundaryError) {
            return;
          }

          event.preventDefault();
          dateButtonRef.current?.focus();
        }}
      >
        <input type="hidden" name="accountId" value={initialValues.accountId} />

        {state.status === 'error' &&
        state.message &&
        !isBillingQuotaErrorMessage(state.message) ? (
          <StatusAlert
            variant="error"
            title="Impossible d’enregistrer ces valorisations"
            description={state.message}
            className="rounded-xl"
          />
        ) : null}

        <PortfolioDateField
          ariaLabel="Date de valorisation (requis)"
          buttonRef={dateButtonRef}
          error={dateBoundaryError ?? undefined}
          hiddenInputName="valuedAt"
          label="Date de valorisation"
          value={valuedAt}
          onChange={setValuedAt}
        />

        <PortfolioValuationPositionFields
          accountKind={accountKind}
          onInputRef={(index, element) => {
            valueInputRefs.current[index] = element;
          }}
          onValueChange={(positionId, value) =>
            setValuesByPositionId((currentValues) => ({
              ...currentValues,
              [positionId]: value,
            }))
          }
          positions={positions}
          valueError={state.valueError}
          valuesByPositionId={valuesByPositionId}
        />

        <AccountDialogFormActions
          disabled={Boolean(dateBoundaryError)}
          onCancel={onCancel}
          pending={pending}
          pendingLabel="Enregistrement…"
          submitLabel="Ajouter les valorisations"
        />
      </form>

      <Dialog open={upgradeDialogOpen} onOpenChange={setUpgradeDialogOpen}>
        <DialogContent>
          <BillingQuotaUpgradeDialogContent
            currentPlan={currentPlan}
            reason="valuations"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
