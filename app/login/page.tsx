import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { SignInAnalyticsCapture } from '@/components/auth/sign-in-analytics-capture';
import { SignInButton } from '@/components/auth/sign-in-button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { StatusAlert } from '@/components/ui/status-alert';
import { ANALYTICS_SOURCES } from '@/lib/analytics/client';
import { FREE_START_NOTICE } from '@/lib/billing/billing-acquisition-copy';
import { getOptionalAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { AUTH_ERROR_CODES } from '@/lib/constants/auth-errors';
import { LOGIN_COPY } from '@/lib/constants/login';
import { APP_ROUTES } from '@/lib/constants/routes';

type LoginPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    interval?: string | string[];
    next?: string | string[];
    plan?: string | string[];
  }>;
};

export const metadata: Metadata = {
  title: 'Connexion',
  description:
    'Connexion à Patriviz avec Google pour accéder à votre espace de suivi patrimonial.',
  robots: {
    index: false,
    follow: true,
  },
};

/**
 * Public login page that centralizes Google OAuth entry and legal notices.
 *
 * @param props Search parameters returned by OAuth callbacks.
 * @returns The login screen or redirects authenticated users to the dashboard.
 */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const redirectTo = getLoginRedirectTarget(params);
  const user = await getOptionalAuthenticatedAppUser();

  if (user) {
    redirect(redirectTo);
  }

  const errorCode = getSingleSearchParamValue(params.error);
  const showAccessDenied = errorCode === AUTH_ERROR_CODES.accessDenied;

  return (
    <>
      <AnalyticsPageView
        event="public_page_viewed"
        pathname={APP_ROUTES.login}
        source={ANALYTICS_SOURCES.login}
      />
      <SignInAnalyticsCapture />
      <PublicHeaderServer />
      <main className="grid flex-1 place-items-center bg-background px-6 py-12 text-white lg:px-10">
        <div className="mx-auto flex w-full max-w-4xl justify-center">
          <Card className="w-full max-w-xl px-6 py-6 sm:px-8 sm:py-8">
            <CardLabel>Connexion</CardLabel>
            <CardTitle className="mt-3" size="xl">
              {LOGIN_COPY.pageHeading}
            </CardTitle>
            <CardDescription className="mt-3" size="lg">
              {LOGIN_COPY.pageIntro}
            </CardDescription>

            {showAccessDenied ? (
              <StatusAlert
                className="mt-5 rounded-xl !px-4 !py-4"
                variant="error"
                description={LOGIN_COPY.accessDenied}
              />
            ) : null}

            <div className="mt-6">
              <SignInButton redirectTo={redirectTo} />
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {FREE_START_NOTICE}
            </p>

            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              Après Google, une étape de confirmation vous demandera d’accepter
              les{' '}
              <Link
                href={APP_ROUTES.terms}
                className="font-medium text-foreground underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Conditions d’utilisation
              </Link>{' '}
              et la{' '}
              <Link
                href={APP_ROUTES.privacy}
                className="font-medium text-foreground underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Politique de confidentialité
              </Link>
              , si vous ne l’avez pas déjà fait.
            </p>
          </Card>
        </div>
      </main>
    </>
  );
}

function getLoginRedirectTarget(params: {
  interval?: string | string[] | undefined;
  next?: string | string[] | undefined;
  plan?: string | string[] | undefined;
}) {
  const interval = getBillingIntervalIntent(
    getSingleSearchParamValue(params.interval),
  );
  const next = getSafeInternalPath(getSingleSearchParamValue(params.next));
  const plan = getBillingPlanIntent(getSingleSearchParamValue(params.plan));

  if (!next) {
    return APP_ROUTES.dashboard;
  }

  if (
    (next === APP_ROUTES.checkoutPlan || next === APP_ROUTES.settingsBilling) &&
    plan
  ) {
    const target = new URL(next, 'https://patriviz.local');
    if (interval) {
      target.searchParams.set('interval', interval);
    }
    target.searchParams.set('plan', plan);

    if (next === APP_ROUTES.settingsBilling) {
      target.hash = 'changer-formule';
    }

    return `${target.pathname}${target.search}${target.hash}`;
  }

  return next;
}

function getSingleSearchParamValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getSafeInternalPath(value: string | undefined) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) {
    return null;
  }

  return value;
}

function getBillingPlanIntent(value: string | undefined) {
  return value === 'ESSENTIAL' || value === 'PRO' ? value : null;
}

function getBillingIntervalIntent(value: string | undefined) {
  return value === 'annual' || value === 'monthly' ? value : null;
}
