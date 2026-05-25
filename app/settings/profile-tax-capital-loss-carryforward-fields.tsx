/**
 * @fileoverview Capital-loss carryforward rows for profile tax settings.
 */

import { type Dispatch, type SetStateAction, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { CurrencyInput } from '@/components/ui/currency-input';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { InlineRowActionButton } from '@/components/ui/row-actions';

const CURRENT_TAX_YEAR = new Date().getFullYear();

type CapitalLossCarryforwardRow = {
  amount: string;
  id: string;
  taxYear: string;
};

type ProfileTaxCapitalLossCarryforwardFieldsProps = {
  amountError: string | null;
  pending: boolean;
  taxCapitalLossCarryforwardAmount: string | null;
  taxCapitalLossCarryforwards: {
    amount: string;
    notes: string | null;
    taxYear: number;
  }[];
  taxCapitalLossCarryforwardTaxYear: number | null;
  taxYearError: string | null;
};

/**
 * Renders editable yearly capital-loss carryforward rows.
 *
 * @param props Persisted carryforward values and form action state.
 * @returns Capital-loss carryforward field group.
 */
export function ProfileTaxCapitalLossCarryforwardFields({
  amountError,
  pending,
  taxCapitalLossCarryforwardAmount,
  taxCapitalLossCarryforwards,
  taxCapitalLossCarryforwardTaxYear,
  taxYearError,
}: ProfileTaxCapitalLossCarryforwardFieldsProps) {
  const [taxCapitalLossCarryforwardRows, setTaxCapitalLossCarryforwardRows] =
    useState(() =>
      getInitialCapitalLossCarryforwardRows({
        taxCapitalLossCarryforwardAmount,
        taxCapitalLossCarryforwards,
        taxCapitalLossCarryforwardTaxYear,
      }),
    );

  return (
    <div className="space-y-3">
      <FormFieldLabel>Moins-values mobilières reportables</FormFieldLabel>
      <p className="text-sm leading-6 text-muted-foreground">
        Renseignez ici les pertes déjà déclarées sur vos ventes de titres
        imposables, par exemple sur un CTO. Patriviz les utilise uniquement pour
        estimer la part taxable de futures plus-values CTO. Laissez vide si vous
        n’avez pas de moins-value reportable connue.
      </p>
      <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
        <div className="hidden grid-cols-[minmax(0,1fr)_minmax(7rem,0.45fr)_2.5rem] gap-3 border-b border-border px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground sm:grid">
          <span>Montant reportable</span>
          <span>Année fiscale</span>
          <span className="sr-only">Action</span>
        </div>
        {taxCapitalLossCarryforwardRows.map((row, index) => (
          <CapitalLossCarryforwardEditableRow
            amountError={amountError}
            index={index}
            key={row.id}
            pending={pending}
            row={row}
            rowsCount={taxCapitalLossCarryforwardRows.length}
            setRows={setTaxCapitalLossCarryforwardRows}
            taxYearError={taxYearError}
          />
        ))}
        <div className="border-t border-border bg-card/40 px-4 py-3">
          <ActionButton
            type="button"
            variant="surface"
            size="compact"
            iconStart={<Plus aria-hidden="true" className="h-4 w-4" />}
            disabled={pending}
            onClick={() =>
              setTaxCapitalLossCarryforwardRows((currentRows) => [
                ...currentRows,
                createEmptyCapitalLossCarryforwardRow(
                  `capital-loss-carryforward-new-${currentRows.length}`,
                ),
              ])
            }
          >
            Ajouter une année
          </ActionButton>
        </div>
      </div>
      <p
        id="taxCapitalLossCarryforwardAmount-help"
        className="text-sm text-muted-foreground"
      >
        Ajoutez une ligne par année. Elles sont utilisées pour réduire
        l’assiette taxable estimée des CTO quand des moins-values reportables
        existent hors Patriviz.
      </p>
      {amountError ? (
        <p
          id="taxCapitalLossCarryforwardAmount-error"
          className="text-sm text-destructive"
        >
          {amountError}
        </p>
      ) : null}
      <p
        id="taxCapitalLossCarryforwardTaxYear-help"
        className="text-sm text-muted-foreground"
      >
        Chaque ligne doit contenir un montant et une année. Une année ne peut
        apparaître qu’une fois.
      </p>
      {taxYearError ? (
        <p
          id="taxCapitalLossCarryforwardTaxYear-error"
          className="text-sm text-destructive"
        >
          {taxYearError}
        </p>
      ) : null}
    </div>
  );
}

function CapitalLossCarryforwardEditableRow({
  amountError,
  index,
  pending,
  row,
  rowsCount,
  setRows,
  taxYearError,
}: {
  amountError: string | null;
  index: number;
  pending: boolean;
  row: CapitalLossCarryforwardRow;
  rowsCount: number;
  setRows: Dispatch<SetStateAction<CapitalLossCarryforwardRow[]>>;
  taxYearError: string | null;
}) {
  return (
    <div className="relative grid gap-3 border-b border-border/70 px-4 py-4 pr-14 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_minmax(6.5rem,0.45fr)_2.5rem] sm:items-start sm:pr-4">
      <div className="space-y-2">
        <FormFieldLabel htmlFor={`${row.id}-amount`} className="sm:sr-only">
          Montant
        </FormFieldLabel>
        <CurrencyInput
          id={`${row.id}-amount`}
          name="taxCapitalLossCarryforwardAmounts"
          value={row.amount}
          onChange={(event) =>
            updateCapitalLossCarryforwardRow(setRows, row.id, {
              amount: event.target.value,
            })
          }
          min="0"
          step="0.01"
          placeholder="0.00"
          aria-describedby="taxCapitalLossCarryforwardAmount-help taxCapitalLossCarryforwardAmount-error"
          aria-invalid={Boolean(amountError)}
          disabled={pending}
        />
      </div>
      <div className="space-y-2">
        <FormFieldLabel htmlFor={`${row.id}-tax-year`} className="sm:sr-only">
          Année
        </FormFieldLabel>
        <Input
          id={`${row.id}-tax-year`}
          name="taxCapitalLossCarryforwardTaxYears"
          type="number"
          inputMode="numeric"
          min="2000"
          max={CURRENT_TAX_YEAR}
          step="1"
          value={row.taxYear}
          onChange={(event) =>
            updateCapitalLossCarryforwardRow(setRows, row.id, {
              taxYear: event.target.value,
            })
          }
          placeholder="2025"
          aria-describedby="taxCapitalLossCarryforwardTaxYear-help taxCapitalLossCarryforwardTaxYear-error"
          aria-invalid={Boolean(taxYearError)}
          disabled={pending}
        />
      </div>
      {rowsCount > 1 ? (
        <InlineRowActionButton
          label="Supprimer cette année de moins-value reportable"
          tooltip="Supprimer"
          variant="negative"
          className="absolute top-4 right-4 sm:static sm:mt-1.5"
          disabled={pending}
          onClick={() =>
            setRows((currentRows) =>
              currentRows.filter((currentRow) => currentRow.id !== row.id),
            )
          }
        >
          <Trash2 aria-hidden="true" />
        </InlineRowActionButton>
      ) : null}
      {index === 0 ? (
        <>
          <input
            type="hidden"
            name="taxCapitalLossCarryforwardAmount"
            value={row.amount}
          />
          <input
            type="hidden"
            name="taxCapitalLossCarryforwardTaxYear"
            value={row.taxYear}
          />
        </>
      ) : null}
    </div>
  );
}

function getInitialCapitalLossCarryforwardRows(input: {
  taxCapitalLossCarryforwardAmount: string | null;
  taxCapitalLossCarryforwards: {
    amount: string;
    notes: string | null;
    taxYear: number;
  }[];
  taxCapitalLossCarryforwardTaxYear: number | null;
}): CapitalLossCarryforwardRow[] {
  if (input.taxCapitalLossCarryforwards.length > 0) {
    return input.taxCapitalLossCarryforwards.map((carryforward, index) => ({
      amount: carryforward.amount,
      id: `capital-loss-carryforward-${carryforward.taxYear}-${index}`,
      taxYear: carryforward.taxYear.toString(),
    }));
  }

  if (
    input.taxCapitalLossCarryforwardAmount &&
    input.taxCapitalLossCarryforwardTaxYear
  ) {
    return [
      {
        amount: input.taxCapitalLossCarryforwardAmount,
        id: 'capital-loss-carryforward-legacy',
        taxYear: input.taxCapitalLossCarryforwardTaxYear.toString(),
      },
    ];
  }

  return [
    createEmptyCapitalLossCarryforwardRow('capital-loss-carryforward-empty'),
  ];
}

function createEmptyCapitalLossCarryforwardRow(
  id: string,
): CapitalLossCarryforwardRow {
  return {
    amount: '',
    id,
    taxYear: '',
  };
}

function updateCapitalLossCarryforwardRow(
  setRows: Dispatch<SetStateAction<CapitalLossCarryforwardRow[]>>,
  rowId: string,
  patch: Partial<Pick<CapitalLossCarryforwardRow, 'amount' | 'taxYear'>>,
) {
  setRows((currentRows) =>
    currentRows.map((row) =>
      row.id === rowId
        ? {
            ...row,
            ...patch,
          }
        : row,
    ),
  );
}
