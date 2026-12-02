import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

import { LandingProductPreview } from '@/app/_marketing/landing-product-preview';
import { LandingFeatureShowcase } from '@/app/_marketing/landing-feature-showcase';
import { PatrivizLogo } from '@/components/app/patriviz-logo';
import { ThemeModeSelector } from '@/components/app/theme-mode-selector';
import { SignInButton } from '@/components/auth/sign-in-button';
import { AUTH_ERROR_CODES } from '@/lib/constants/auth-errors';
import { APP_ROUTES } from '@/lib/constants/routes';

export const metadata: Metadata = {
  title: 'Votre patrimoine, enfin lisible',
  description:
    'Patriviz réunit vos comptes et éclaire leur évolution dans un espace personnel accessible sur invitation.',
  robots: { index: false, follow: false },
};

type HomePageProps = {
  searchParams?: Promise<{ error?: string | string[] }>;
};

/** Presents Patriviz with fictional data and keeps Google access invitation-only. */
export default async function HomePage({ searchParams }: HomePageProps = {}) {
  const params = await searchParams;
  const error = Array.isArray(params?.error) ? params.error[0] : params?.error;
  const denied = error === AUTH_ERROR_CODES.accessDenied;

  return (
    <main className="flex-1 bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-6 py-5 lg:px-10">
          <PatrivizLogo size="sm" />
          <div className="flex items-center gap-4">
            <span className="hidden text-sm font-medium text-muted-foreground sm:inline">
              Espace personnel sur invitation
            </span>
            <ThemeModeSelector />
          </div>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-7xl items-center gap-10 px-6 py-12 md:gap-14 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:px-10 lg:py-20">
        <div className="min-w-0">
          <h1 className="max-w-[13ch] text-balance text-4xl font-semibold leading-[1.12] tracking-[-0.03em] sm:text-5xl xl:text-6xl">
            Votre patrimoine, enfin lisible.
          </h1>
          <p className="mt-6 max-w-[48ch] text-pretty text-base leading-8 text-muted-foreground sm:text-lg">
            Retrouvez vos comptes, vos placements et leur évolution au même
            endroit. Patriviz relie vos données aux indicateurs qui vous aident
            à comprendre votre patrimoine.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
            <Link
              href={APP_ROUTES.demo}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Explorer la démo
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <p className="text-xs leading-5 text-muted-foreground">
              Données fictives · Lecture seule
            </p>
          </div>

          <div className="mt-8 max-w-md border-t border-border pt-6">
            <h2 className="text-base font-semibold">Accès sur invitation</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Votre adresse Google doit avoir été autorisée pour accéder à votre
              espace personnel.
            </p>
            {denied ? (
              <p
                role="alert"
                className="mt-5 rounded-lg border border-destructive px-4 py-3 text-sm text-destructive"
              >
                Cette adresse Google n’est pas autorisée à accéder à Patriviz.
              </p>
            ) : null}
            <div className="mt-5">
              <SignInButton redirectTo={APP_ROUTES.dashboard} />
            </div>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Avant de vous connecter, vous pouvez consulter les{' '}
              <Link
                href={APP_ROUTES.terms}
                className="underline underline-offset-4 hover:text-foreground"
              >
                conditions d’utilisation
              </Link>{' '}
              et la{' '}
              <Link
                href={APP_ROUTES.privacy}
                className="underline underline-offset-4 hover:text-foreground"
              >
                politique de confidentialité
              </Link>
              .
            </p>
          </div>
        </div>
        <LandingProductPreview />
      </section>

      <LandingFeatureShowcase />
    </main>
  );
}
