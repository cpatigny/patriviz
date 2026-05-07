'use client';

/**
 * @fileoverview Shared form used to edit one existing manual valuation
 * snapshot.
 */

import { useActionState, useEffect, useRef, useState } from 'react';

import { CurrencyInput } from '@/components/ui/currency-input';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { StatusAlert } from '@/components/ui/status-alert';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { getPortfolioPositionCapabilities } from '@/lib/portfolio/portfolio-position-capabilities';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
} from '@/lib/types/portfolio';

import {
  getTodayDateInputValue,
  PortfolioDateField,
} from './portfolio-date-field';
import { AccountDialogFormActions } from './account-detail-section-primitives';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';

const INITIAL_PORTFOLIO_VALUATION_FORM_STATE: PortfolioValuationFormState = {
  focusField: null,
  message: null,
  status: 'idle',
  valueError: null,
};

type EditPortfolioValuationFormValues = {
  accountId: string;
  accountKind: PortfolioAccountKind;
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
  onSuccess?: (state: PortfolioValuationFormState) => void;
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
  const [valuedAt, setValuedAt] = useState(
    initialValues.valuedAt || getTodayDateInputValue(),
  );
  const [value, setValue] = useState(initialValues.value);
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_PORTFOLIO_VALUATION_FORM_STATE,
  );
  const positionCapabilities = getPortfolioPositionCapabilities(
    initialValues.accountKind,
    initialValues.positionAssetType,
  );

  useActionStateFeedback(state, {
    onSuccess: () => {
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
      valueInputRef.current?.focus();
    }
  }, [state.focusField, state.status]);

  return (
    <form action={formAction} className="space-y-4">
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
        hiddenInputName="valuedAt"
        label="Date de valorisation"
        value={valuedAt}
        onChange={setValuedAt}
      />

      <div className="space-y-2">
        <FormFieldLabel htmlFor="portfolio-valuation-value" required>
          {positionCapabilities.valuationLabel}
        </FormFieldLabel>
        <p className="text-sm leading-5 text-muted-foreground">
          <span className="font-medium text-white">
            {positionCapabilities.valuationBasisLabel}.
          </span>{' '}
          {positionCapabilities.valuationDescription}
        </p>
        <CurrencyInput
          ref={valueInputRef}
          id="portfolio-valuation-value"
          name="value"
          min="0.01"
          step="0.01"
          placeholder={positionCapabilities.valuationPlaceholder}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-invalid={Boolean(state.valueError)}
          aria-describedby={
            state.valueError ? 'portfolio-valuation-value-error' : undefined
          }
          className="text-left"
        />
        {state.valueError ? (
          <p
            id="portfolio-valuation-value-error"
            className="text-sm text-red-300"
          >
            {state.valueError}
          </p>
        ) : null}
      </div>

      <AccountDialogFormActions
        onCancel={onCancel}
        pending={pending}
        pendingLabel="Enregistrement..."
        submitLabel="Enregistrer"
      />
    </form>
  );
}
