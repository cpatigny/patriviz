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
    <main className="flex min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 lg:px-10 lg:py-10">
      <section
        className="mx-auto flex w-full max-w-7xl items-center"
        aria-labelledby="accounts-error-title"
      >
        <div className="w-full max-w-2xl space-y-4">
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
        </div>
      </section>
    </main>
  );
}

function reportClientError(error: Error & { digest?: string }) {
  if (typeof window === 'undefined' || !('reportError' in window)) {
    return;
  }

  window.reportError(error);
}
