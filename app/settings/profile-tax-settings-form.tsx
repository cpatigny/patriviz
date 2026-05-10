'use client';

import { useActionState, useState } from 'react';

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
  taxHouseholdStatusError: null,
};

type ProfileTaxSettingsFormProps = {
  taxHouseholdStatus: 'COUPLE' | 'SINGLE' | null;
};

/**
 * Renders the profile tax settings form used by portfolio tax estimates.
 *
 * @param props Persisted profile tax settings.
 * @returns Client form that updates the current profile's tax settings.
 */
export function ProfileTaxSettingsForm({
  taxHouseholdStatus,
}: ProfileTaxSettingsFormProps) {
  const [selectedTaxHouseholdStatus, setSelectedTaxHouseholdStatus] = useState(
    taxHouseholdStatus ?? '',
  );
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

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? <LoadingSpinner /> : null}
        Enregistrer
      </button>
    </form>
  );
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
