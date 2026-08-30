'use client';

import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { StatusAlert } from '@/components/ui/status-alert';

type AccountsErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

/** Displays a recoverable, public-safe failure state for the accounts route. */
export default function AccountsError({ error, reset }: AccountsErrorProps) {
  useEffect(() => {
    reportClientError(error);
  }, [error]);

  return (
    <section
      className="max-w-2xl space-y-4"
      aria-labelledby="accounts-error-title"
    >
      <h1
        id="accounts-error-title"
        className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
      >
        Impossible de charger vos comptes
      </h1>
      <StatusAlert
        action={
          <Button type="button" onClick={reset}>
            Réessayer
          </Button>
        }
        description="Nous n’avons pas pu afficher vos comptes pour le moment. Vérifiez votre connexion puis réessayez."
        variant="error"
      />
    </section>
  );
}

function reportClientError(error: Error & { digest?: string }) {
  if (typeof window === 'undefined' || !('reportError' in window)) {
    return;
  }

  window.reportError(error);
}
