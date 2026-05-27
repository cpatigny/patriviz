'use client';

/**
 * @fileoverview Shared form used to add one dated batch of manual valuation
 * snapshots across several positions.
 */

import { useActionState, useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import { StatusAlert } from '@/components/ui/status-alert';
import { isBillingQuotaErrorMessage } from '@/lib/billing/billing-quota-messages';
import { APP_ROUTES } from '@/lib/constants/routes';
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
  const [state, formAction, pending] = useActionState(
    action,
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

      {state.status === 'error' && state.message ? (
        <StatusAlert
          variant="error"
          title="Impossible d’enregistrer ces valorisations"
          description={state.message}
          action={
            isBillingQuotaErrorMessage(state.message) ? (
              <Link
                href={APP_ROUTES.settingsBilling}
                className="inline-flex min-h-9 items-center justify-center rounded-lg border border-app-danger-text/30 bg-app-danger-surface px-3 text-sm font-medium text-app-danger-text transition-colors hover:bg-app-danger-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-danger-text/30"
              >
                Voir les plans
              </Link>
            ) : null
          }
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
  );
}
