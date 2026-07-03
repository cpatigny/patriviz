'use client';

/**
 * @fileoverview Position value fields used by manual valuation forms.
 */

import { useId, useMemo, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { CurrencyInput } from '@/components/ui/currency-input';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { StatusAlert } from '@/components/ui/status-alert';
import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import { getPortfolioPositionCapabilities } from '@/lib/portfolio/portfolio-position-capabilities';
import { getPortfolioPositionAssetTypeLabel } from '@/lib/portfolio/position-type-metadata';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';

import { PortfolioValuationBasisHelp } from './account-detail-section-primitives';
import {
  getAccountDetailSubjectCopy,
  getPortfolioValuationFormCopy,
} from './account-detail-copy';
import { getPortfolioValuationFieldCopy } from './portfolio-valuation-field-copy';

type PortfolioValuationPositionFieldsProps = {
  accountKind: PortfolioAccountKind;
  disabled?: boolean | undefined;
  isAccountOnboarding?: boolean;
  onInputRef: (index: number, element: HTMLInputElement | null) => void;
  onValueChange: (positionId: string, value: string) => void;
  positions: PortfolioPositionHoldingSummary[];
  valueError: string | null;
  valuesByPositionId: Record<string, string>;
};

/**
 * Renders the position rows and guidance for a dated valuation batch.
 *
 * @param props Position valuation field inputs and callbacks.
 * @returns Position value field section.
 */
export function PortfolioValuationPositionFields({
  accountKind,
  disabled = false,
  isAccountOnboarding = false,
  onInputRef,
  onValueChange,
  positions,
  valueError,
  valuesByPositionId,
}: PortfolioValuationPositionFieldsProps) {
  const includeUnheldPositionsId = useId();
  const [includeUnheldPositions, setIncludeUnheldPositions] = useState(false);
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
        const valuationFieldCopy = getPortfolioValuationFieldCopy(
          accountKind,
          capabilities,
        );

        return {
          description: [
            getPortfolioPositionAssetTypeLabel(position.assetType, accountKind),
            position.symbol,
            position.isin,
          ]
            .filter(Boolean)
            .join(' · '),
          id: position.id,
          isUnheld: !isAccountOnboarding && shouldShowUnheldStatus(position),
          label: position.label,
          valuationBasisLabel: valuationFieldCopy.valuationBasisLabel,
          valuationDescription: valuationFieldCopy.valuationDescription,
          valuationLabel: valuationFieldCopy.valuationLabel,
          valuationPlaceholder: valuationFieldCopy.valuationPlaceholder,
        };
      }),
    [accountKind, displayedPositions, isAccountOnboarding],
  );
  const selectionDescription = isAccountOnboarding
    ? 'Renseignez les valeurs connues pour compléter le suivi du compte pendant sa configuration.'
    : valuationCopy.selectionDescription;

  return (
    <section className="space-y-2">
      <div className="space-y-1">
        <FormFieldLabel required>Valeurs à renseigner</FormFieldLabel>
        <p className="text-sm text-muted-foreground">{selectionDescription}</p>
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
            disabled={disabled}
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

      <PortfolioValuationPositionRowsTable
        disabled={disabled}
        onInputRef={onInputRef}
        onValueChange={onValueChange}
        positions={positionRows}
        rowHeaderLabel={valuationCopy.rowHeaderLabel}
        valueError={valueError}
        valuesByPositionId={valuesByPositionId}
      />

      {valueError ? (
        <p
          id="portfolio-valuation-values-error"
          className="text-sm text-red-300"
        >
          {valueError}
        </p>
      ) : null}
    </section>
  );
}

type PortfolioValuationPositionRowData = {
  description: string;
  id: string;
  isUnheld: boolean;
  label: string;
  valuationBasisLabel: string;
  valuationDescription: string;
  valuationLabel: string;
  valuationPlaceholder: string;
};

function PortfolioValuationPositionRowsTable({
  disabled,
  onInputRef,
  onValueChange,
  positions,
  rowHeaderLabel,
  valueError,
  valuesByPositionId,
}: {
  disabled: boolean;
  onInputRef: (index: number, element: HTMLInputElement | null) => void;
  onValueChange: (positionId: string, value: string) => void;
  positions: PortfolioValuationPositionRowData[];
  rowHeaderLabel: string;
  valueError: string | null;
  valuesByPositionId: Record<string, string>;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_11rem] sm:bg-muted/40">
        <div className="px-4 py-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {rowHeaderLabel}
        </div>
        <div className="px-4 py-3 text-right text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Valeur à saisir
        </div>
      </div>

      <div className="divide-y divide-border">
        {positions.map((position, index) => (
          <PortfolioValuationPositionRow
            disabled={disabled}
            index={index}
            key={position.id}
            onInputRef={onInputRef}
            onValueChange={onValueChange}
            position={position}
            value={valuesByPositionId[position.id] ?? ''}
            valueError={valueError}
          />
        ))}
      </div>
    </div>
  );
}

function PortfolioValuationPositionRow({
  disabled,
  index,
  onInputRef,
  onValueChange,
  position,
  value,
  valueError,
}: {
  disabled: boolean;
  index: number;
  onInputRef: (index: number, element: HTMLInputElement | null) => void;
  onValueChange: (positionId: string, value: string) => void;
  position: PortfolioValuationPositionRowData;
  value: string;
  valueError: string | null;
}) {
  return (
    <div className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_11rem] sm:items-center">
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
              Vendue ou soldée d&apos;après les opérations enregistrées.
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
          ref={(element) => onInputRef(index, element)}
          id={`portfolio-valuation-value-${position.id}`}
          name="positionValues"
          min="0.01"
          step="0.01"
          placeholder={position.valuationPlaceholder}
          value={value}
          disabled={disabled}
          onChange={(event) => onValueChange(position.id, event.target.value)}
          aria-invalid={Boolean(valueError)}
          aria-describedby={
            valueError ? 'portfolio-valuation-values-error' : undefined
          }
          className="text-left"
        />
      </div>
    </div>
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
    return `1 ${singular} vendu ou soldé d'après les opérations enregistrées est masqué par défaut. S’il ne doit plus apparaître dans le suivi courant, vous pouvez l'archiver depuis la liste des ${plural}.`;
  }

  return `${positionCount} ${plural} vendus ou soldés d'après les opérations enregistrées sont masqués par défaut. S’ils ne doivent plus apparaître dans le suivi courant, vous pouvez les archiver depuis la liste des ${plural}.`;
}

function formatUnheldPositionsWarningTitle(
  singular: string,
  capitalizedPlural: string,
) {
  return `${capitalizedPlural} vendus ou soldés`;
}

function formatIncludeUnheldPositionsLabel(singular: string, plural: string) {
  return `Inclure les ${plural} vendus ou soldés`;
}

function shouldShowUnheldStatus(position: PortfolioPositionHoldingSummary) {
  return (
    position.hasHoldingHistory === true && Number(position.holdingValue) === 0
  );
}
