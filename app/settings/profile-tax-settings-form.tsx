'use client';

import { useActionState, useState } from 'react';
import { Save } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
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
  TAX_MARGINAL_INCOME_RATE_BRACKETS,
  TAX_HOUSEHOLD_STATUS_LABELS,
  TAX_HOUSEHOLD_STATUSES,
} from '@/lib/auth/profile-tax-settings';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';

import {
  updateProfileTaxSettingsAction,
  type ProfileTaxSettingsFormState,
} from './actions';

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
  taxCapitalLossCarryforwardTaxYear,
  taxHouseholdStatus,
  taxMarginalIncomeRate,
}: ProfileTaxSettingsFormProps) {
  const [selectedTaxHouseholdStatus, setSelectedTaxHouseholdStatus] = useState(
    taxHouseholdStatus ?? '',
  );
  const [selectedTaxMarginalIncomeRate, setSelectedTaxMarginalIncomeRate] =
    useState(taxMarginalIncomeRate ?? '');
  const [
    taxCapitalLossCarryforwardAmountInput,
    setTaxCapitalLossCarryforwardAmountInput,
  ] = useState(taxCapitalLossCarryforwardAmount ?? '');
  const [
    taxCapitalLossCarryforwardTaxYearInput,
    setTaxCapitalLossCarryforwardTaxYearInput,
  ] = useState(taxCapitalLossCarryforwardTaxYear?.toString() ?? '');
  const [state, formAction, pending] = useActionState(
    updateProfileTaxSettingsAction,
    INITIAL_PROFILE_TAX_SETTINGS_FORM_STATE,
  );

  useActionStateFeedback(state);

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <FormFieldLabel>Foyer fiscal</FormFieldLabel>
        <input
          type="hidden"
          name="taxHouseholdStatus"
          value={selectedTaxHouseholdStatus}
        />
        <Select
          value={selectedTaxHouseholdStatus}
          onValueChange={(value) => setSelectedTaxHouseholdStatus(value ?? '')}
        >
          <SelectTrigger
            aria-label="Foyer fiscal"
            aria-describedby="taxHouseholdStatus-help taxHouseholdStatus-error"
            aria-invalid={Boolean(state.taxHouseholdStatusError)}
            className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
            size="lg"
            disabled={pending}
          >
            <SelectValue placeholder="Non renseigné">
              {getTaxHouseholdStatusLabel(selectedTaxHouseholdStatus)}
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
        <p
          id="taxHouseholdStatus-help"
          className="text-sm text-muted-foreground"
        >
          Utilisé pour choisir l’abattement assurance-vie après 8 ans : 4 600 €
          pour une personne seule, 9 200 € pour un couple.
        </p>
        {state.taxHouseholdStatusError ? (
          <p id="taxHouseholdStatus-error" className="text-sm text-destructive">
            {state.taxHouseholdStatusError}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <FormFieldLabel>Taux marginal d’imposition</FormFieldLabel>
        <input
          type="hidden"
          name="taxMarginalIncomeRate"
          value={selectedTaxMarginalIncomeRate}
        />
        <Select
          value={selectedTaxMarginalIncomeRate}
          onValueChange={(value) =>
            setSelectedTaxMarginalIncomeRate(value ?? '')
          }
        >
          <SelectTrigger
            aria-label="Taux marginal d’imposition"
            aria-describedby="taxMarginalIncomeRate-help taxMarginalIncomeRate-error"
            aria-invalid={Boolean(state.taxMarginalIncomeRateError)}
            className="w-full border-border bg-muted px-3.5 text-white hover:bg-app-fill-hover"
            size="lg"
            disabled={pending}
          >
            <SelectValue placeholder="Non renseigné">
              {getTaxMarginalIncomeRateLabel(selectedTaxMarginalIncomeRate)}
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
        {state.taxMarginalIncomeRateError ? (
          <p
            id="taxMarginalIncomeRate-error"
            className="text-sm text-destructive"
          >
            {state.taxMarginalIncomeRateError}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <FormFieldLabel htmlFor="taxCapitalLossCarryforwardAmount">
          Moins-values mobilières reportables
        </FormFieldLabel>
        <Input
          id="taxCapitalLossCarryforwardAmount"
          name="taxCapitalLossCarryforwardAmount"
          inputMode="decimal"
          value={taxCapitalLossCarryforwardAmountInput}
          onChange={(event) =>
            setTaxCapitalLossCarryforwardAmountInput(event.target.value)
          }
          placeholder="0,00"
          aria-describedby="taxCapitalLossCarryforwardAmount-help taxCapitalLossCarryforwardAmount-error"
          aria-invalid={Boolean(state.taxCapitalLossCarryforwardAmountError)}
          disabled={pending}
        />
        <p
          id="taxCapitalLossCarryforwardAmount-help"
          className="text-sm text-muted-foreground"
        >
          Utilisées pour réduire l’assiette taxable estimée des CTO quand des
          moins-values reportables existent hors Patriviz.
        </p>
        {state.taxCapitalLossCarryforwardAmountError ? (
          <p
            id="taxCapitalLossCarryforwardAmount-error"
            className="text-sm text-destructive"
          >
            {state.taxCapitalLossCarryforwardAmountError}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <FormFieldLabel htmlFor="taxCapitalLossCarryforwardTaxYear">
          Année de la moins-value
        </FormFieldLabel>
        <Input
          id="taxCapitalLossCarryforwardTaxYear"
          name="taxCapitalLossCarryforwardTaxYear"
          inputMode="numeric"
          value={taxCapitalLossCarryforwardTaxYearInput}
          onChange={(event) =>
            setTaxCapitalLossCarryforwardTaxYearInput(event.target.value)
          }
          placeholder="2025"
          aria-describedby="taxCapitalLossCarryforwardTaxYear-help taxCapitalLossCarryforwardTaxYear-error"
          aria-invalid={Boolean(state.taxCapitalLossCarryforwardTaxYearError)}
          disabled={pending}
        />
        <p
          id="taxCapitalLossCarryforwardTaxYear-help"
          className="text-sm text-muted-foreground"
        >
          Requise uniquement si un montant est renseigné. La moins-value est
          retenue jusqu’à la dixième année suivant sa constatation.
        </p>
        {state.taxCapitalLossCarryforwardTaxYearError ? (
          <p
            id="taxCapitalLossCarryforwardTaxYear-error"
            className="text-sm text-destructive"
          >
            {state.taxCapitalLossCarryforwardTaxYearError}
          </p>
        ) : null}
      </div>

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
