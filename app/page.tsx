import type { Metadata } from 'next';
import Link from 'next/link';

import { SignInButton } from '@/components/auth/sign-in-button';
import { AUTH_ERROR_CODES } from '@/lib/constants/auth-errors';
import { APP_ROUTES } from '@/lib/constants/routes';

export const metadata: Metadata = {
  title: 'Accès privé',
  description:
    'Patriviz est un espace privé de suivi patrimonial accessible sur invitation.',
  robots: { index: false, follow: false },
};

type HomePageProps = {
  searchParams?: Promise<{ error?: string | string[] }>;
};

/** Presents the only public Patriviz entry and Google sign-in. */
export default async function HomePage({ searchParams }: HomePageProps = {}) {
  const params = await searchParams;
  const error = Array.isArray(params?.error) ? params.error[0] : params?.error;
  const denied = error === AUTH_ERROR_CODES.accessDenied;

  return (
    <main className="flex min-h-[70vh] flex-1 items-center justify-center bg-background px-6 py-16 text-foreground">
      <section className="w-full max-w-xl rounded-2xl border border-border bg-card px-7 py-10 shadow-sm sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Patriviz
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Accès privé à votre suivi patrimonial
        </h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground">
          Patriviz est réservé aux personnes invitées. Connectez-vous avec
          l’adresse Google autorisée pour retrouver votre espace.
        </p>
        {denied ? (
          <p
            role="alert"
            className="mt-5 rounded-lg border border-destructive px-4 py-3 text-sm text-destructive"
          >
            Cette adresse Google n’est pas autorisée à accéder à Patriviz.
          </p>
        ) : null}
        <div className="mt-8">
          <SignInButton redirectTo={APP_ROUTES.dashboard} />
        </div>
        <p className="mt-6 text-sm leading-6 text-muted-foreground">
          En vous connectant, vous pourrez consulter les{' '}
          <Link
            href={APP_ROUTES.terms}
            className="underline underline-offset-4"
          >
            conditions d’utilisation
          </Link>{' '}
          et la{' '}
          <Link
            href={APP_ROUTES.privacy}
            className="underline underline-offset-4"
          >
            politique de confidentialité
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
