'use client';

/**
 * @fileoverview Shared position combobox field used by account transaction and
 * valuation forms.
 */

import * as React from 'react';
import { ChevronDown } from 'lucide-react';

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxSearchIcon,
  ComboboxTrigger,
} from '@/components/ui/combobox';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { PORTFOLIO_POSITION_ASSET_TYPE_LABELS } from '@/lib/constants/portfolio';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

type PositionComboboxOption = {
  description: string;
  id: string;
  label: string;
  searchText: string;
};

type PortfolioPositionComboboxFieldProps = {
  alertId?: string;
  ariaLabel: string;
  describedBy?: string;
  disabled?: boolean;
  emptyDescription?: string | null;
  id: string;
  label: string;
  name?: string;
  placeholder?: string;
  positions: PortfolioPositionSummary[];
  required?: boolean;
  selectedPositionId: string;
  showAlertDescription?: boolean;
  onValueChange: (positionId: string) => void;
};

const EMPTY_POSITION_PLACEHOLDER = 'Créez d’abord une position';
const FILLED_POSITION_EMPTY_STATE = 'Aucune position trouvée';
const EMPTY_POSITION_EMPTY_STATE = 'Aucune position disponible';

/**
 * Shared searchable position picker with the same UX contract across account
 * transaction and valuation forms.
 */
export const PortfolioPositionComboboxField = React.forwardRef<
  HTMLInputElement,
  PortfolioPositionComboboxFieldProps
>(function PortfolioPositionComboboxField(
  {
    alertId,
    ariaLabel,
    describedBy,
    disabled = false,
    emptyDescription = null,
    id,
    label,
    name = 'positionId',
    placeholder = 'Rechercher une position',
    positions,
    required = false,
    selectedPositionId,
    showAlertDescription = false,
    onValueChange,
  },
  ref,
) {
  const positionOptions = React.useMemo(
    () => buildPositionComboboxOptions(positions),
    [positions],
  );
  const selectedPosition = React.useMemo(
    () =>
      positionOptions.find((position) => position.id === selectedPositionId) ??
      null,
    [positionOptions, selectedPositionId],
  );
  const {
    describedByValue,
    emptyStateText,
    hasAvailablePositions,
    placeholderText,
  } = getPositionComboboxPresentationState({
    alertId,
    describedBy,
    placeholder,
    positionsCount: positions.length,
    showAlertDescription,
  });

  return (
    <div className="space-y-2">
      <FormFieldLabel htmlFor={id} required={required}>
        {label}
      </FormFieldLabel>

      <Combobox
        name={name}
        items={positionOptions}
        value={selectedPosition}
        onValueChange={(nextPosition) => onValueChange(nextPosition?.id ?? '')}
        itemToStringLabel={(item) => item.label}
        itemToStringValue={(item) => item.id}
      >
        <ComboboxInputGroup>
          <ComboboxSearchIcon />
          <ComboboxInput
            ref={ref}
            id={id}
            aria-label={ariaLabel}
            placeholder={placeholderText}
            disabled={disabled || !hasAvailablePositions}
            aria-describedby={describedByValue}
            className="border-0 bg-transparent py-[0.6875rem] pr-10 pl-9 shadow-none focus-visible:border-0 focus-visible:ring-0"
          />
          <ComboboxTrigger className="absolute right-1.5 top-1/2 -translate-y-1/2">
            <ChevronDown className="h-4 w-4" />
          </ComboboxTrigger>
        </ComboboxInputGroup>

        <ComboboxContent>
          <ComboboxEmpty>{emptyStateText}</ComboboxEmpty>
          <ComboboxList>
            {(position: PositionComboboxOption) => (
              <ComboboxItem key={position.id} value={position}>
                <ComboboxItemIndicator />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {position.label}
                  </span>
                  <span
                    data-slot="combobox-item-secondary"
                    className="mt-0.5 block truncate text-xs text-muted-foreground"
                  >
                    {position.description}
                  </span>
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>

      {selectedPosition ? (
        <p className="text-sm text-muted-foreground">
          {selectedPosition.description}
        </p>
      ) : emptyDescription ? (
        <p className="text-sm text-muted-foreground">{emptyDescription}</p>
      ) : null}
    </div>
  );
});

function buildPositionComboboxOptions(positions: PortfolioPositionSummary[]) {
  return positions.map((position) => ({
    description: formatPositionSummary(position),
    id: position.id,
    label: position.label,
    searchText: [
      position.label,
      position.symbol,
      position.isin,
      PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType],
    ]
      .filter(Boolean)
      .join(' '),
  }));
}

function formatPositionSummary(position: PortfolioPositionSummary) {
  return [
    PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType],
    position.symbol,
    position.isin,
  ]
    .filter(Boolean)
    .join(' · ');
}

function getPositionComboboxPresentationState({
  alertId,
  describedBy,
  placeholder,
  positionsCount,
  showAlertDescription,
}: {
  alertId: string | undefined;
  describedBy: string | undefined;
  placeholder: string;
  positionsCount: number;
  showAlertDescription: boolean;
}) {
  const hasAvailablePositions = positionsCount > 0;

  return {
    describedByValue: showAlertDescription && alertId ? alertId : describedBy,
    emptyStateText: hasAvailablePositions
      ? FILLED_POSITION_EMPTY_STATE
      : EMPTY_POSITION_EMPTY_STATE,
    hasAvailablePositions,
    placeholderText: hasAvailablePositions
      ? placeholder
      : EMPTY_POSITION_PLACEHOLDER,
  };
}
