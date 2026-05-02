'use client';

/**
 * @fileoverview Shared form used to edit one existing manual valuation
 * snapshot.
 */

import { useActionState, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { StatusAlert } from '@/components/ui/status-alert';

import {
  getTodayDateInputValue,
  PortfolioDateField,
} from './portfolio-date-field';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';

const INITIAL_PORTFOLIO_VALUATION_FORM_STATE: PortfolioValuationFormState = {
  focusField: null,
  message: null,
  status: 'idle',
  valueError: null,
};

type EditPortfolioValuationFormValues = {
  accountId: string;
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
  onSuccess?: () => void;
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
  const lastHandledSuccessMessageRef = useRef<string | null>(null);
  const [valuedAt, setValuedAt] = useState(
    initialValues.valuedAt || getTodayDateInputValue(),
  );
  const [value, setValue] = useState(initialValues.value);
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_PORTFOLIO_VALUATION_FORM_STATE,
  );

  useEffect(() => {
    if (state.status === 'success' && state.message) {
      if (lastHandledSuccessMessageRef.current === state.message) {
        return;
      }

      lastHandledSuccessMessageRef.current = state.message;
      toast.success(state.message);
      onSuccess?.();
      return;
    }

    if (state.status !== 'success') {
      lastHandledSuccessMessageRef.current = null;
    }

    if (state.focusField === 'valuedAt') {
      dateButtonRef.current?.focus();
      return;
    }

    if (state.focusField === 'value') {
      valueInputRef.current?.focus();
    }
  }, [onSuccess, state]);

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
          Valeur
        </FormFieldLabel>
        <Input
          ref={valueInputRef}
          id="portfolio-valuation-value"
          name="value"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          placeholder="500"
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

      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-11 rounded-xl border-border bg-transparent px-4 text-zinc-200 hover:border-app-border-hover hover:bg-muted hover:text-white"
            onClick={onCancel}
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
              <span>Enregistrement...</span>
            </>
          ) : (
            'Enregistrer'
          )}
        </Button>
      </div>
    </form>
  );
}
