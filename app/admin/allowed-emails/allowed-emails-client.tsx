'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import type { AllowedGoogleEmailEntry } from '@/lib/auth/allowed-google-email-repository';
import {
  addAllowedGoogleEmailAction,
  removeAllowedGoogleEmailAction,
  updateAllowedGoogleEmailAction,
  type InvitationActionState,
} from './actions';

/**
 * Renders owner-only Google invitation forms and their safe result messages.
 *
 * @param props Current invitations, including the protected owner.
 * @returns Accessible invitation management controls.
 */
export function AllowedEmailsClient({
  entries,
}: {
  entries: AllowedGoogleEmailEntry[];
}) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const [result, setResult] = useState<InvitationActionState | null>(null);

  function submit(
    event: FormEvent<HTMLFormElement>,
    action: (formData: FormData) => Promise<InvitationActionState>,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const response = await action(formData);
      setResult(response);
      if (
        response.status === 'success' &&
        action === addAllowedGoogleEmailAction
      ) {
        form.reset();
      }
      if (response.status === 'success') router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => submit(event, addAllowedGoogleEmailAction)}
      >
        <div className="min-w-64 flex-1 space-y-2">
          <label
            htmlFor="new-allowed-email"
            className="block text-sm font-medium"
          >
            Adresse Google à autoriser
          </label>
          <input
            id="new-allowed-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={320}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-foreground"
          />
        </div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-50"
        >
          Ajouter
        </button>
      </form>

      {result ? (
        <p role="status" aria-live="polite" className="text-sm">
          {result.message}
        </p>
      ) : null}

      <ul className="space-y-3" aria-label="Adresses Google autorisées">
        {entries.map((entry) => (
          <li key={entry.id} className="rounded-xl border border-border p-4">
            {entry.isOwner ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-medium">{entry.email}</span>
                <span className="text-sm text-muted-foreground">
                  Owner · accès protégé
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-end gap-3">
                <form
                  className="flex min-w-64 flex-1 flex-wrap items-end gap-3"
                  onSubmit={(event) =>
                    submit(event, updateAllowedGoogleEmailAction)
                  }
                >
                  <input type="hidden" name="id" value={entry.id} />
                  <div className="min-w-64 flex-1 space-y-2">
                    <label
                      htmlFor={`email-${entry.id}`}
                      className="block text-sm font-medium"
                    >
                      Adresse Google autorisée
                    </label>
                    <input
                      id={`email-${entry.id}`}
                      type="email"
                      name="email"
                      defaultValue={entry.email}
                      required
                      maxLength={320}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-foreground"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={pending}
                    className="rounded-lg border border-border px-4 py-2 disabled:opacity-50"
                  >
                    Modifier
                  </button>
                </form>
                <form
                  onSubmit={(event) => {
                    if (!window.confirm(`Retirer l'accès à ${entry.email} ?`)) {
                      event.preventDefault();
                      return;
                    }
                    submit(event, removeAllowedGoogleEmailAction);
                  }}
                >
                  <input type="hidden" name="id" value={entry.id} />
                  <button
                    type="submit"
                    disabled={pending}
                    className="rounded-lg border border-destructive px-4 py-2 text-destructive disabled:opacity-50"
                  >
                    Retirer {entry.email}
                  </button>
                </form>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
