'use client';

import { useActionState, useState } from 'react';
import { Save } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { StatusAlert } from '@/components/ui/status-alert';
import { useActionStateFeedback } from '@/lib/hooks/use-action-state-feedback';
import { MAX_PROFILE_DISPLAY_NAME_LENGTH } from '@/lib/validation/profile-display-name';

import {
  updateProfileDisplayNameAction,
  type ProfileDisplayNameFormState,
} from './actions';

const INITIAL_PROFILE_DISPLAY_NAME_FORM_STATE: ProfileDisplayNameFormState = {
  displayNameError: null,
  message: null,
  status: 'idle',
};

type ProfileDisplayNameFormProps = {
  fallbackName: string | null;
  initialDisplayName: string | null;
};

/**
 * Renders the editable display-name settings form for the current profile.
 *
 * @param props Current custom display name and provider fallback name.
 * @returns Client form that updates the profile display name.
 */
export function ProfileDisplayNameForm({
  fallbackName,
  initialDisplayName,
}: ProfileDisplayNameFormProps) {
  const [displayName, setDisplayName] = useState(initialDisplayName ?? '');
  const [state, formAction, pending] = useActionState(
    updateProfileDisplayNameAction,
    INITIAL_PROFILE_DISPLAY_NAME_FORM_STATE,
  );

  useActionStateFeedback(state);

  return (
    <form action={formAction} className="space-y-4">
      {state.status === 'error' && state.message ? (
        <StatusAlert
          id="profile-display-name-alert"
          className="rounded-xl !px-4 !py-4"
          variant="error"
          description={state.message}
        />
      ) : null}

      <div className="space-y-2">
        <FormFieldLabel htmlFor="profile-display-name" optional>
          Nom dans Patriviz
        </FormFieldLabel>
        <Input
          id="profile-display-name"
          name="displayName"
          autoComplete="name"
          maxLength={MAX_PROFILE_DISPLAY_NAME_LENGTH}
          placeholder={fallbackName ?? 'Votre nom'}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          aria-describedby="profile-display-name-help profile-display-name-error"
          aria-invalid={state.displayNameError ? 'true' : undefined}
          disabled={pending}
        />
        <p
          id="profile-display-name-help"
          className="text-sm leading-6 text-muted-foreground"
        >
          Ce nom est affiché dans Patriviz. Laissez vide pour utiliser le nom de
          votre compte Google lorsqu’il est disponible.
        </p>
        {state.displayNameError ? (
          <p
            id="profile-display-name-error"
            className="text-sm text-destructive"
          >
            {state.displayNameError}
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
        Enregistrer le nom
      </ActionButton>
    </form>
  );
}
