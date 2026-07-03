'use client';

/**
 * @fileoverview Shared form used to edit one existing manual valuation
 * snapshot.
 */

import { useActionState, useEffect, useId, useRef, useState } from 'react';

import { CurrencyInput } from '@/components/ui/currency-input';
import { StatusAlert } from '@/components/ui/status-alert';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { getPortfolioPositionCapabilities } from '@/lib/portfolio/portfolio-position-capabilities';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
} from '@/lib/types/portfolio';

import {
  getTodayDateInputValue,
  isDateInputAfterMaximum,
  isDateInputBeforeMinimum,
  PortfolioDateField,
} from './portfolio-date-field';
import {
  AccountDialogFormActions,
  AccountFormField,
  PortfolioValuationBasisHelp,
} from './account-detail-section-primitives';
import { getPortfolioValuationFieldCopy } from './portfolio-valuation-field-copy';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';
import {
  useValuationClientSlowTiming,
  type ValuationClientSlowTimingControls,
} from '../_hooks/use-valuation-client-slow-timing';

const INITIAL_PORTFOLIO_VALUATION_FORM_STATE: PortfolioValuationFormState = {
  focusField: null,
  message: null,
  status: 'idle',
  valueError: null,
};
const ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE =
  'La date ne peut pas être antérieure à l’ouverture du compte.';
const FUTURE_HISTORY_DATE_MESSAGE = 'La date ne peut pas être dans le futur.';

type EditPortfolioValuationFormValues = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  accountOpenedAt?: string | undefined;
  positionAssetType: PortfolioPositionAssetType;
  snapshotId: string;
  value: string;
  valuedAt: string;
};

type EditPortfolioValuationFormProps = {
  action: (
    state: PortfolioValuationFormState,
    formData: FormData,
  ) => Promise<PortfolioValuationFormState>;
  initialValues: EditPortfolioValuationFormValues;
  onCancel?: () => void;
  onSuccess?: (
    state: PortfolioValuationFormState,
    timing: ValuationClientSlowTimingControls,
  ) => void;
};

/**
 * Shared form used to update one existing valuation snapshot.
 */
export function EditPortfolioValuationForm({
  action,
  initialValues,
  onCancel,
  onSuccess,
}: EditPortfolioValuationFormProps) {
  const dateButtonRef = useRef<HTMLButtonElement>(null);
  const valueInputRef = useRef<HTMLInputElement>(null);
  const formId = useId();
  const [valuedAt, setValuedAt] = useState(
    initialValues.valuedAt || getTodayDateInputValue(),
  );
  const [value, setValue] = useState(initialValues.value);
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_PORTFOLIO_VALUATION_FORM_STATE,
  );
  const slowTiming = useValuationClientSlowTiming(
    'update',
    pending,
    state.status,
  );
  const positionCapabilities = getPortfolioPositionCapabilities(
    initialValues.accountKind,
    initialValues.positionAssetType,
  );
  const valuationFieldCopy = getPortfolioValuationFieldCopy(
    initialValues.accountKind,
    positionCapabilities,
  );
  const valueFieldId = `${formId}-portfolio-valuation-value`;
  const valueErrorId = `${valueFieldId}-error`;
  const todayDateInputValue = getTodayDateInputValue();
  const dateBoundaryError = getPortfolioHistoryDateBoundaryError({
    accountOpenedAt: initialValues.accountOpenedAt,
    todayDateInputValue,
    value: valuedAt,
  });

  useActionStateFeedback(state, {
    onSuccess: () => {
      slowTiming.markOnSuccess();
      onSuccess?.(state, slowTiming);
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
      valueInputRef.current?.focus();
    }
  }, [state.focusField, state.status]);

  return (
    <form
      action={formAction}
      className="space-y-4"
      onSubmit={(event) => {
        if (!dateBoundaryError) {
          slowTiming.markSubmit();
          return;
        }

        event.preventDefault();
        dateButtonRef.current?.focus();
      }}
    >
      <input type="hidden" name="accountId" value={initialValues.accountId} />
      <input type="hidden" name="snapshotId" value={initialValues.snapshotId} />

      {state.status === 'error' && state.message ? (
        <StatusAlert
          variant="error"
          title="Impossible de mettre à jour cette valorisation"
          description={state.message}
          className="rounded-xl"
        />
      ) : null}

      <PortfolioDateField
        ariaLabel="Date de valorisation (requis)"
        buttonRef={dateButtonRef}
        disabled={pending}
        error={dateBoundaryError ?? undefined}
        hiddenInputName="valuedAt"
        label="Date de valorisation"
        max={todayDateInputValue}
        value={valuedAt}
        onChange={setValuedAt}
      />

      <AccountFormField
        id={valueFieldId}
        label={valuationFieldCopy.valuationLabel}
        required
        help={
          <PortfolioValuationBasisHelp
            description={valuationFieldCopy.valuationDescription}
            label={valuationFieldCopy.valuationBasisLabel}
          />
        }
      >
        <CurrencyInput
          ref={valueInputRef}
          id={valueFieldId}
          name="value"
          min="0.01"
          step="0.01"
          placeholder={valuationFieldCopy.valuationPlaceholder}
          value={value}
          disabled={pending}
          onChange={(event) => setValue(event.target.value)}
          aria-invalid={Boolean(state.valueError)}
          aria-describedby={state.valueError ? valueErrorId : undefined}
          className="text-left"
        />
        {state.valueError ? (
          <p id={valueErrorId} className="text-sm text-red-300">
            {state.valueError}
          </p>
        ) : null}
      </AccountFormField>

      <AccountDialogFormActions
        disabled={Boolean(dateBoundaryError)}
        onCancel={onCancel}
        pending={pending}
        pendingLabel="Enregistrement…"
        submitLabel="Enregistrer"
      />
    </form>
  );
}

function getPortfolioHistoryDateBoundaryError({
  accountOpenedAt,
  todayDateInputValue,
  value,
}: {
  accountOpenedAt: string | undefined;
  todayDateInputValue: string;
  value: string;
}) {
  if (isDateInputBeforeMinimum(value, accountOpenedAt)) {
    return ACCOUNT_HISTORY_BEFORE_OPENED_MESSAGE;
  }

  if (isDateInputAfterMaximum(value, todayDateInputValue)) {
    return FUTURE_HISTORY_DATE_MESSAGE;
  }

  return null;
}
