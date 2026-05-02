'use client';

/**
 * @fileoverview Shared form used to add one dated batch of manual valuation
 * snapshots across several positions.
 */

import * as React from 'react';
import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { StatusAlert } from '@/components/ui/status-alert';
import { PORTFOLIO_POSITION_ASSET_TYPE_LABELS } from '@/lib/constants/portfolio';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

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

type PortfolioValuationFormValues = {
  accountId: string;
  valuedAt: string;
};

type AddPortfolioValuationFormProps = {
  action: (
    state: PortfolioValuationFormState,
    formData: FormData,
  ) => Promise<PortfolioValuationFormState>;
  initialValues: PortfolioValuationFormValues;
  onCancel?: () => void;
  onSuccess?: () => void;
  positions: PortfolioPositionSummary[];
};

/**
 * Shared manual valuation snapshot form.
 */
export function AddPortfolioValuationForm({
  action,
  initialValues,
  onCancel,
  onSuccess,
  positions,
}: AddPortfolioValuationFormProps) {
  const dateButtonRef = useRef<HTMLButtonElement>(null);
  const lastHandledSuccessMessageRef = useRef<string | null>(null);
  const valueInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [valuedAt, setValuedAt] = useState(
    initialValues.valuedAt || getTodayDateInputValue(),
  );
  const [valuesByPositionId, setValuesByPositionId] = useState<
    Record<string, string>
  >({});
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_PORTFOLIO_VALUATION_FORM_STATE,
  );
  const positionRows = useMemo(
    () =>
      positions.map((position) => ({
        description: [
          PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType],
          position.symbol,
          position.isin,
        ]
          .filter(Boolean)
          .join(' · '),
        id: position.id,
        label: position.label,
      })),
    [positions],
  );

  useEffect(() => {
    if (state.status === 'success' && state.message) {
      if (lastHandledSuccessMessageRef.current === state.message) {
        return;
      }

      lastHandledSuccessMessageRef.current = state.message;
      setValuesByPositionId({});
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
      valueInputRefs.current.find(Boolean)?.focus();
    }
  }, [onSuccess, state]);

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

      <section className="space-y-2">
        <div className="space-y-1">
          <FormFieldLabel required>Positions à valoriser</FormFieldLabel>
          <p className="text-sm text-muted-foreground">
            Renseignez uniquement les lignes que vous voulez valoriser à cette
            date.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-border">
          <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_11rem] sm:bg-muted/40">
            <div className="px-4 py-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Position
            </div>
            <div className="px-4 py-3 text-right text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Valeur
            </div>
          </div>

          <div className="divide-y divide-border">
            {positionRows.map((position, index) => (
              <div
                key={position.id}
                className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_11rem] sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <input type="hidden" name="positionIds" value={position.id} />
                  <p className="truncate text-sm font-medium text-white">
                    {position.label}
                  </p>
                  {position.description ? (
                    <p className="truncate text-sm text-muted-foreground">
                      {position.description}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2 sm:space-y-0">
                  <FormFieldLabel
                    htmlFor={`portfolio-valuation-value-${position.id}`}
                    className="sm:sr-only"
                  >
                    Valeur pour {position.label}
                  </FormFieldLabel>
                  <Input
                    ref={(element) => {
                      valueInputRefs.current[index] = element;
                    }}
                    id={`portfolio-valuation-value-${position.id}`}
                    name="positionValues"
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    placeholder="500"
                    value={valuesByPositionId[position.id] ?? ''}
                    onChange={(event) =>
                      setValuesByPositionId((currentValues) => ({
                        ...currentValues,
                        [position.id]: event.target.value,
                      }))
                    }
                    aria-invalid={Boolean(state.valueError)}
                    aria-describedby={
                      state.valueError
                        ? 'portfolio-valuation-values-error'
                        : undefined
                    }
                    className="text-left"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {state.valueError ? (
          <p
            id="portfolio-valuation-values-error"
            className="text-sm text-red-300"
          >
            {state.valueError}
          </p>
        ) : null}
      </section>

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
            'Ajouter les valorisations'
          )}
        </Button>
      </div>
    </form>
  );
}
