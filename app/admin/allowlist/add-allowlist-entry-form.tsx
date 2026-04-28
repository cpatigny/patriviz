'use client';

import { useActionState, useEffect, useRef, useState } from 'react';

import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { StatusAlert } from '@/components/ui/status-alert';
import { Textarea } from '@/components/ui/textarea';
import {
  MAX_ALLOWLIST_EMAIL_LENGTH,
  MAX_ALLOWLIST_NOTE_LENGTH,
} from '@/lib/validation/allowlist';

import {
  addAllowlistEntryAction,
  type AddAllowlistEntryState,
} from './actions';

const INITIAL_ADD_ALLOWLIST_ENTRY_STATE: AddAllowlistEntryState = {
  emailError: null,
  focusField: null,
  message: null,
  status: 'idle',
};

/**
 * Client form for adding a new allowed email from the admin allowlist page.
 */
export function AddAllowlistEntryForm({
  onSuccess,
}: {
  onSuccess?: () => void;
}) {
  const emailInputRef = useRef<HTMLInputElement>(null);
  const lastHandledSuccessMessageRef = useRef<string | null>(null);
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [state, formAction, pending] = useActionState(
    addAllowlistEntryAction,
    INITIAL_ADD_ALLOWLIST_ENTRY_STATE,
  );

  useEffect(() => {
    if (state.status === 'success' && state.message) {
      if (lastHandledSuccessMessageRef.current === state.message) {
        return;
      }

      lastHandledSuccessMessageRef.current = state.message;
      queueMicrotask(() => {
        setEmail('');
        setNote('');
      });
      emailInputRef.current?.focus();
      toast.success(state.message);
      onSuccess?.();
      return;
    }

    if (state.status !== 'success') {
      lastHandledSuccessMessageRef.current = null;
    }

    if (state.focusField === 'email') {
      emailInputRef.current?.focus();
    }
  }, [onSuccess, state.focusField, state.message, state.status]);

  const emailHelpId = 'allowlist-email-help';
  const emailAlertId = 'allowlist-form-alert';
  const emailDescribedBy =
    state.status === 'error' && state.message
      ? `${emailHelpId} ${emailAlertId}`
      : emailHelpId;

  return (
    <form action={formAction} className="space-y-4">
      {state.status === 'error' && state.message ? (
        <StatusAlert
          id={emailAlertId}
          className="rounded-xl !px-4 !py-4"
          variant="error"
          description={state.message}
        />
      ) : null}

      <div className="space-y-2">
        <FormFieldLabel htmlFor="allowlist-email" required>
          Adresse e-mail
        </FormFieldLabel>
        <Input
          ref={emailInputRef}
          id="allowlist-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="prenom@exemple.com"
          maxLength={MAX_ALLOWLIST_EMAIL_LENGTH}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-describedby={emailDescribedBy}
          aria-invalid={state.emailError ? 'true' : undefined}
          disabled={pending}
        />
        <p id={emailHelpId} className="text-muted-foreground text-sm leading-6">
          L’adresse sera normalisée en minuscules avant enregistrement.
        </p>
      </div>

      <div className="space-y-2">
        <FormFieldLabel htmlFor="allowlist-note" optional>
          Note
        </FormFieldLabel>
        <Textarea
          id="allowlist-note"
          name="note"
          maxLength={MAX_ALLOWLIST_NOTE_LENGTH}
          placeholder="Contexte d’accès, membre de la famille, test..."
          value={note}
          onChange={(event) => setNote(event.target.value)}
          disabled={pending}
        />
        <p className="text-muted-foreground text-sm leading-6">
          Champ optionnel pour garder un repère sur l’origine de l’accès.
        </p>
      </div>

      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="h-11 w-full rounded-xl bg-white text-zinc-950 hover:bg-[#e3e7ec] focus-visible:ring-white/20"
      >
        {pending ? (
          <>
            <LoadingSpinner className="text-zinc-700" />
            <span>Ajout en cours...</span>
          </>
        ) : (
          'Ajouter l’adresse'
        )}
      </Button>
    </form>
  );
}
