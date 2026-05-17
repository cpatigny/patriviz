'use client';

/**
 * @fileoverview Shared form used to add one dated batch of manual valuation
 * snapshots across several positions.
 */

import * as React from 'react';
import { useActionState, useEffect, useMemo, useRef, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { CurrencyInput } from '@/components/ui/currency-input';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_POSITION_ASSET_TYPE_LABELS,
} from '@/lib/constants/portfolio';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import { getPortfolioPositionCapabilities } from '@/lib/portfolio/portfolio-position-capabilities';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';

import {
  getTodayDateInputValue,
  PortfolioDateField,
} from './portfolio-date-field';
import {
  AccountDialogFormActions,
  PortfolioValuationBasisHelp,
} from './account-detail-section-primitives';
import {
  getAccountDetailSubjectCopy,
  getPortfolioValuationFormCopy,
} from './account-detail-copy';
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
  const includeUnheldPositionsId = React.useId();
  const dateButtonRef = useRef<HTMLButtonElement>(null);
  const valueInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [valuedAt, setValuedAt] = useState(
    () => initialValues.valuedAt || getTodayDateInputValue(),
  );
  const [valuesByPositionId, setValuesByPositionId] = useState<
    Record<string, string>
  >({});
  const [includeUnheldPositions, setIncludeUnheldPositions] = useState(false);
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_PORTFOLIO_VALUATION_FORM_STATE,
  );
  const positionsWithCurrentHolding = useMemo(
    () => positions.filter(shouldShowPositionByDefault),
    [positions],
  );
  const unheldPositions = useMemo(
    () =>
      positions.filter((position) => !shouldShowPositionByDefault(position)),
    [positions],
  );
  const displayedPositions = includeUnheldPositions
    ? positions
    : positionsWithCurrentHolding;
  const valuationCopy = getPortfolioValuationFormCopy(accountKind);
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);
  const singleBalance = isSingleBalancePortfolioAccountKind(accountKind);
  const displayedCashPositionsCount = displayedPositions.filter(
    (position) => position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash,
  ).length;
  const positionRows = useMemo(
    () =>
      displayedPositions.map((position) => {
        const capabilities = getPortfolioPositionCapabilities(
          accountKind,
          position.assetType,
        );

        return {
          description: [
            PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType],
            position.symbol,
            position.isin,
          ]
            .filter(Boolean)
            .join(' · '),
          id: position.id,
          isUnheld: shouldShowUnheldStatus(position),
          label: position.label,
          valuationBasisLabel: capabilities.valuationBasisLabel,
          valuationDescription: capabilities.valuationDescription,
          valuationLabel: capabilities.valuationLabel,
          valuationPlaceholder: capabilities.valuationPlaceholder,
        };
      }),
    [accountKind, displayedPositions],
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

      <section className="space-y-2">
        <div className="space-y-1">
          <FormFieldLabel required>Valeurs à renseigner</FormFieldLabel>
          <p className="text-sm text-muted-foreground">
            {valuationCopy.selectionDescription}
          </p>
        </div>

        {displayedCashPositionsCount > 0 && !singleBalance ? (
          <StatusAlert
            className="rounded-xl"
            description="Le solde espèces du compte est déjà intégré à la valeur totale depuis les opérations. Valorisez une position de type liquidités uniquement si elle représente une poche manuelle distincte."
            title="Liquidités déjà suivies par le solde espèces"
            variant="warning"
          />
        ) : null}

        {unheldPositions.length > 0 ? (
          <StatusAlert
            className="rounded-xl"
            description={getUnheldPositionsWarningDescription(
              unheldPositions.length,
              subjectCopy.singular,
              subjectCopy.plural,
            )}
            title={formatUnheldPositionsWarningTitle(
              subjectCopy.singular,
              subjectCopy.capitalizedPlural,
            )}
            variant="warning"
          />
        ) : null}

        {unheldPositions.length > 0 ? (
          <label
            htmlFor={includeUnheldPositionsId}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3 py-3 text-sm text-white transition-colors hover:bg-muted/60"
          >
            <Checkbox
              id={includeUnheldPositionsId}
              checked={includeUnheldPositions}
              onCheckedChange={(checked) =>
                setIncludeUnheldPositions(checked === true)
              }
            />
            <span className="grid gap-1">
              <span className="font-medium">
                {formatIncludeUnheldPositionsLabel(
                  subjectCopy.singular,
                  subjectCopy.plural,
                )}
              </span>
              <span className="text-muted-foreground">
                {valuationCopy.includeUnheldDescription}
              </span>
            </span>
          </label>
        ) : null}

        <div className="overflow-hidden rounded-xl border border-border">
          <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_11rem] sm:bg-muted/40">
            <div className="px-4 py-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {valuationCopy.rowHeaderLabel}
            </div>
            <div className="px-4 py-3 text-right text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Valeur à saisir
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
                  <p className="text-xs leading-5 text-muted-foreground">
                    <PortfolioValuationBasisHelp
                      description={position.valuationDescription}
                      label={position.valuationBasisLabel}
                    />
                    {position.isUnheld ? (
                      <span className="block font-medium text-app-warning-text">
                        Vendue ou soldée d&apos;après les opérations
                        enregistrées.
                      </span>
                    ) : null}
                  </p>
                </div>

                <div className="space-y-2 sm:space-y-0">
                  <FormFieldLabel
                    htmlFor={`portfolio-valuation-value-${position.id}`}
                    className="sm:sr-only"
                  >
                    {position.valuationLabel} pour {position.label}
                  </FormFieldLabel>
                  <CurrencyInput
                    ref={(element) => {
                      valueInputRefs.current[index] = element;
                    }}
                    id={`portfolio-valuation-value-${position.id}`}
                    name="positionValues"
                    min="0.01"
                    step="0.01"
                    placeholder={position.valuationPlaceholder}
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

      <AccountDialogFormActions
        onCancel={onCancel}
        pending={pending}
        pendingLabel="Enregistrement..."
        submitLabel="Ajouter les valorisations"
      />
    </form>
  );
}

function shouldShowPositionByDefault(
  position: PortfolioPositionHoldingSummary,
) {
  if (!position.hasHoldingHistory) {
    return true;
  }

  return Number(position.holdingValue) > 0;
}

function getUnheldPositionsWarningDescription(
  positionCount: number,
  singular: string,
  plural: string,
) {
  if (positionCount === 1) {
    if (singular === 'position') {
      return "1 position vendue ou soldée d'après les opérations enregistrées est masquée par défaut. Si elle ne doit plus apparaître dans le suivi courant, vous pouvez l'archiver depuis la liste des positions.";
    }

    return `1 ${singular} vendu ou soldé d'après les opérations enregistrées est masqué par défaut. S’il ne doit plus apparaître dans le suivi courant, vous pouvez l'archiver depuis la liste des ${plural}.`;
  }

  if (singular === 'position') {
    return `${positionCount} positions vendues ou soldées d'après les opérations enregistrées sont masquées par défaut. Si elles ne doivent plus apparaître dans le suivi courant, vous pouvez les archiver depuis la liste des positions.`;
  }

  return `${positionCount} ${plural} vendus ou soldés d'après les opérations enregistrées sont masqués par défaut. S’ils ne doivent plus apparaître dans le suivi courant, vous pouvez les archiver depuis la liste des ${plural}.`;
}

function formatUnheldPositionsWarningTitle(
  singular: string,
  capitalizedPlural: string,
) {
  if (singular === 'position') {
    return 'Positions vendues ou soldées';
  }

  return `${capitalizedPlural} vendus ou soldés`;
}

function formatIncludeUnheldPositionsLabel(singular: string, plural: string) {
  if (singular === 'position') {
    return 'Inclure les positions vendues ou soldées';
  }

  return `Inclure les ${plural} vendus ou soldés`;
}

function shouldShowUnheldStatus(position: PortfolioPositionHoldingSummary) {
  return (
    position.hasHoldingHistory === true && Number(position.holdingValue) === 0
  );
}
