'use client';

import { useActionState, useState } from 'react';
import { Save } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  getTaxMarginalIncomeRateBracket,
  isTaxMarginalIncomeRate,
  TAX_HOUSEHOLD_STATUS_LABELS,
  TAX_HOUSEHOLD_STATUSES,
  TAX_MARGINAL_INCOME_RATE_BRACKETS,
} from '@/lib/auth/profile-tax-settings';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  updateProfileTaxSettingsAction,
  type ProfileTaxSettingsFormState,
} from './actions';
import { ProfileTaxCapitalLossCarryforwardFields } from './profile-tax-capital-loss-carryforward-fields';

const INITIAL_PROFILE_TAX_SETTINGS_FORM_STATE: ProfileTaxSettingsFormState = {
  message: null,
  status: 'idle',
  taxCapitalLossCarryforwardAmountError: null,
  taxCapitalLossCarryforwardTaxYearError: null,
  taxHouseholdStatusError: null,
  taxMarginalIncomeRateError: null,
};
type ProfileTaxSettingsFormProps = {
  taxCapitalLossCarryforwardAmount: string | null;
  taxCapitalLossCarryforwards: {
    amount: string;
    notes: string | null;
    taxYear: number;
  }[];
  taxCapitalLossCarryforwardTaxYear: number | null;
  taxHouseholdStatus: 'COUPLE' | 'SINGLE' | null;
  taxMarginalIncomeRate:
    | 'RATE_0'
    | 'RATE_11'
    | 'RATE_30'
    | 'RATE_41'
    | 'RATE_45'
    | null;
};

/**
 * Renders the profile tax settings form used by portfolio tax estimates.
 *
 * @param props Persisted profile tax settings.
 * @returns Client form that updates the current profile's tax settings.
 */
export function ProfileTaxSettingsForm({
  taxCapitalLossCarryforwardAmount,
  taxCapitalLossCarryforwards,
  taxCapitalLossCarryforwardTaxYear,
  taxHouseholdStatus,
  taxMarginalIncomeRate,
}: ProfileTaxSettingsFormProps) {
  const [selectedTaxHouseholdStatus, setSelectedTaxHouseholdStatus] = useState(
    taxHouseholdStatus ?? '',
  );
  const [selectedTaxMarginalIncomeRate, setSelectedTaxMarginalIncomeRate] =
    useState(taxMarginalIncomeRate ?? '');
  const [state, formAction, pending] = useActionState(
    updateProfileTaxSettingsAction,
    INITIAL_PROFILE_TAX_SETTINGS_FORM_STATE,
  );

  useActionStateFeedback(state);

  return (
    <form action={formAction} className="space-y-4">
      <TaxHouseholdStatusField
        disabled={pending}
        error={state.taxHouseholdStatusError}
        onValueChange={setSelectedTaxHouseholdStatus}
        value={selectedTaxHouseholdStatus}
      />

      <TaxMarginalIncomeRateField
        disabled={pending}
        error={state.taxMarginalIncomeRateError}
        onValueChange={setSelectedTaxMarginalIncomeRate}
        value={selectedTaxMarginalIncomeRate}
      />

      <ProfileTaxCapitalLossCarryforwardFields
        amountError={state.taxCapitalLossCarryforwardAmountError}
        pending={pending}
        taxCapitalLossCarryforwardAmount={taxCapitalLossCarryforwardAmount}
        taxCapitalLossCarryforwards={taxCapitalLossCarryforwards}
        taxCapitalLossCarryforwardTaxYear={taxCapitalLossCarryforwardTaxYear}
        taxYearError={state.taxCapitalLossCarryforwardTaxYearError}
      />

      <ActionButton
        type="submit"
        variant="primary"
        disabled={pending}
        iconStart={
          pending ? (
            <LoadingSpinner />
          ) : (
            <Save aria-hidden="true" className="h-4 w-4" />
          )
        }
      >
        Enregistrer
      </ActionButton>
    </form>
  );
}

function TaxHouseholdStatusField({
  disabled,
  error,
  onValueChange,
  value,
}: {
  disabled: boolean;
  error: string | null;
  onValueChange: (value: string) => void;
  value: string;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel>Foyer fiscal</FormFieldLabel>
      <input type="hidden" name="taxHouseholdStatus" value={value} />
      <Select
        value={value}
        onValueChange={(nextValue) => onValueChange(nextValue ?? '')}
      >
        <SelectTrigger
          aria-label="Foyer fiscal"
          aria-describedby="taxHouseholdStatus-help taxHouseholdStatus-error"
          aria-invalid={Boolean(error)}
          className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
          size="lg"
          disabled={disabled}
        >
          <SelectValue placeholder="Non renseigné">
            {getTaxHouseholdStatusLabel(value)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-card text-white">
          <SelectItem value="" size="lg">
            Non renseigné
          </SelectItem>
          <SelectItem value={TAX_HOUSEHOLD_STATUSES.single} size="lg">
            {TAX_HOUSEHOLD_STATUS_LABELS.SINGLE}
          </SelectItem>
          <SelectItem value={TAX_HOUSEHOLD_STATUSES.couple} size="lg">
            {TAX_HOUSEHOLD_STATUS_LABELS.COUPLE}
          </SelectItem>
        </SelectContent>
      </Select>
      <p id="taxHouseholdStatus-help" className="text-sm text-muted-foreground">
        Utilisé pour choisir l’abattement assurance-vie après 8 ans : 4 600 €
        pour une personne seule, 9 200 € pour un couple.
      </p>
      {error ? (
        <p id="taxHouseholdStatus-error" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function TaxMarginalIncomeRateField({
  disabled,
  error,
  onValueChange,
  value,
}: {
  disabled: boolean;
  error: string | null;
  onValueChange: (value: string) => void;
  value: string;
}) {
  return (
    <div className="space-y-2">
      <FormFieldLabel>Taux marginal d’imposition</FormFieldLabel>
      <input type="hidden" name="taxMarginalIncomeRate" value={value} />
      <Select
        value={value}
        onValueChange={(nextValue) => onValueChange(nextValue ?? '')}
      >
        <SelectTrigger
          aria-label="Taux marginal d’imposition"
          aria-describedby="taxMarginalIncomeRate-help taxMarginalIncomeRate-error"
          aria-invalid={Boolean(error)}
          className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
          size="lg"
          disabled={disabled}
        >
          <SelectValue placeholder="Non renseigné">
            {getTaxMarginalIncomeRateLabel(value)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-card text-white">
          <SelectItem value="" size="lg">
            Non renseigné
          </SelectItem>
          {TAX_MARGINAL_INCOME_RATE_BRACKETS.map((bracket) => (
            <SelectItem key={bracket.value} value={bracket.value} size="lg">
              {bracket.label} - {bracket.incomeRangeLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p
        id="taxMarginalIncomeRate-help"
        className="text-sm text-muted-foreground"
      >
        Aide indicative basée sur le barème progressif par part. Utilisé pour
        estimer la part des versements déduits dans une sortie en capital de
        PER.
      </p>
      {error ? (
        <p
          id="taxMarginalIncomeRate-error"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

function getTaxMarginalIncomeRateLabel(taxMarginalIncomeRate: string) {
  if (isTaxMarginalIncomeRate(taxMarginalIncomeRate)) {
    const bracket = getTaxMarginalIncomeRateBracket(taxMarginalIncomeRate);

    return bracket
      ? `${bracket.label} - ${bracket.incomeRangeLabel}`
      : 'Non renseigné';
  }

  return 'Non renseigné';
}

function getTaxHouseholdStatusLabel(taxHouseholdStatus: string) {
  if (taxHouseholdStatus === TAX_HOUSEHOLD_STATUSES.single) {
    return TAX_HOUSEHOLD_STATUS_LABELS.SINGLE;
  }

  if (taxHouseholdStatus === TAX_HOUSEHOLD_STATUSES.couple) {
    return TAX_HOUSEHOLD_STATUS_LABELS.COUPLE;
  }

  return 'Non renseigné';
}
