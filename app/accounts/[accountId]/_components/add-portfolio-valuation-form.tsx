'use client';

/**
 * @fileoverview Shared form used to add one dated batch of manual valuation
 * snapshots across several positions.
 */

import { useActionState, useEffect, useRef, useState } from 'react';

import { StatusAlert } from '@/components/ui/status-alert';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';

import {
  getTodayDateInputValue,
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
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="accountId" value={initialValues.accountId} />

      {state.status === 'error' && state.message ? (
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
        onCancel={onCancel}
        pending={pending}
        pendingLabel="Enregistrement..."
        submitLabel="Ajouter les valorisations"
      />
    </form>
  );
}
