import { ArrowRight } from 'lucide-react';

import { AnalyticsActionLink } from '@/components/analytics/analytics-action';
import { SignInLinkButton } from '@/components/auth/sign-in-link-button';
import {
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  FREE_START_NOTICE,
  IMPORT_CSV_PLAN_NOTICE,
} from '@/lib/billing/billing-acquisition-copy';

import { LandingProductPreview } from './landing-product-preview';

/** Presents the public promise and a fictitious proof without portfolio access. */
export function LandingHero(): React.JSX.Element {
  return (
    <section
      aria-labelledby="landing-title"
      className="bg-background text-foreground"
    >
      <div className="mx-auto grid w-full max-w-[96rem] items-center gap-10 px-6 py-10 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] lg:gap-12 lg:px-10 lg:py-8">
        <div className="min-w-0 lg:py-8">
          <h1
            id="landing-title"
            className="text-balance text-[2.75rem] font-bold leading-[1.12] tracking-[-0.03em] sm:text-6xl lg:text-[3.5rem] 2xl:text-[3.75rem]"
          >
            Votre patrimoine, enfin lisible.
          </h1>
          <p className="mt-6 max-w-[38ch] text-pretty text-lg leading-relaxed text-muted-foreground sm:text-xl xl:text-2xl">
            PEA, assurance-vie, CTO, crypto : réunissez vos placements sans
            connecter vos comptes bancaires.
          </p>
          <div className="mt-9 flex flex-col gap-2 [--app-action-primary-surface:var(--accent)] [--app-action-primary-text:var(--accent-foreground)] sm:flex-row sm:flex-wrap sm:gap-3">
            <SignInLinkButton
              label="Commencer gratuitement"
              className="w-full px-5 py-4 text-base sm:w-auto sm:px-6 sm:py-5"
            />
            <AnalyticsActionLink
              action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
              destinationPathname={APP_ROUTES.demo}
              href={APP_ROUTES.demo}
              pathname={APP_ROUTES.home}
              source={ANALYTICS_SOURCES.landing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-accent px-5 py-4 text-base font-semibold text-accent transition-colors hover:bg-app-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:px-6 sm:py-5"
            >
              Essayer la démo
              <ArrowRight aria-hidden="true" className="size-4" />
            </AnalyticsActionLink>
          </div>
          <p className="mt-5 text-sm leading-6 text-muted-foreground">
            {FREE_START_NOTICE} Saisie manuelle incluse.{' '}
            {IMPORT_CSV_PLAN_NOTICE}
          </p>
        </div>
        <LandingProductPreview />
      </div>
    </section>
  );
}
