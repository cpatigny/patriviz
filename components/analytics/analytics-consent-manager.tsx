'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

import { GoogleAdsTag } from '@/components/analytics/google-ads-tag';
import { Button } from '@/components/ui/button';
import {
  ANALYTICS_CONSENT_CHANGED_EVENT,
  ANALYTICS_CONSENT_STATUSES,
  denyAnalyticsConsent,
  getAnalyticsConsentStatus,
  grantAnalyticsConsent,
  initAnalyticsIfConsented,
  revokeAnalyticsConsent,
} from '@/lib/analytics/client';
import type { AnalyticsConsentStatus } from '@/lib/analytics/consent';
import {
  denyGoogleAdsConsent,
  initGoogleAdsIfConsented,
} from '@/lib/analytics/google-ads';
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

export const ANALYTICS_PREFERENCES_EVENT = 'patriviz:analytics-preferences';

/**
 * Renders the analytics consent banner and handles preference changes.
 */
export function AnalyticsConsentManager({
  initialStatus = ANALYTICS_CONSENT_STATUSES.pending,
  nonce,
}: {
  initialStatus?: AnalyticsConsentStatus;
  nonce?: string | undefined;
}) {
  const status = useSyncExternalStore(
    subscribeToAnalyticsConsentChanges,
    getAnalyticsConsentStatus,
    () => initialStatus,
  );
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  useEffect(() => {
    if (status === ANALYTICS_CONSENT_STATUSES.granted) {
      void initAnalyticsIfConsented();
      initGoogleAdsIfConsented(true);
    }
  }, [status]);

  useEffect(() => {
    const openPreferences = () => setPreferencesOpen(true);

    window.addEventListener(ANALYTICS_PREFERENCES_EVENT, openPreferences);

    return () => {
      window.removeEventListener(ANALYTICS_PREFERENCES_EVENT, openPreferences);
    };
  }, []);

  const handleGrant = useCallback(() => {
    void grantAnalyticsConsent();
    setPreferencesOpen(false);
    toast.success('Préférences de confidentialité enregistrées.');
  }, []);

  const handleDeny = useCallback(() => {
    denyGoogleAdsConsent();
    if (status === ANALYTICS_CONSENT_STATUSES.granted) {
      revokeAnalyticsConsent();
    } else {
      denyAnalyticsConsent();
    }

    setPreferencesOpen(false);
    toast.success('Préférences de confidentialité enregistrées.');
  }, [status]);

  const googleAdsTag = (
    <GoogleAdsTag
      consentGranted={status === ANALYTICS_CONSENT_STATUSES.granted}
      nonce={nonce}
    />
  );

  if (status !== ANALYTICS_CONSENT_STATUSES.pending && !preferencesOpen) {
    return googleAdsTag;
  }

  return (
    <>
      {googleAdsTag}
      <div
        role="region"
        aria-label="Choix de confidentialité"
        className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-4xl rounded-2xl border border-border bg-background/95 px-4 py-4 text-foreground shadow-2xl shadow-black/20 backdrop-blur supports-[backdrop-filter]:bg-background/88 sm:inset-x-6 sm:bottom-6 sm:px-5"
      >
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 gap-4">
            <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-app-divider-accent-soft bg-app-accent-muted text-accent sm:flex">
              <ShieldCheck aria-hidden="true" className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground">
                Choix de confidentialité
              </h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
                Patriviz utilise des cookies nécessaires au fonctionnement du
                service. Avec votre accord, nous utilisons aussi PostHog pour
                analyser l’utilisation de Patriviz et améliorer le produit,
                ainsi que Google Ads pour mesurer les inscriptions issues de nos
                campagnes. Ces services peuvent alors utiliser des cookies ou le
                stockage local de votre navigateur.
              </p>
              <p className="mt-2 text-sm font-medium text-foreground">
                Votre choix : {getAnalyticsConsentStatusLabel(status)}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium">
                <ConsentLink href={APP_ROUTES.privacy}>
                  Politique de confidentialité
                </ConsentLink>
                <ConsentLink href={APP_ROUTES.cookies}>
                  Politique relative aux cookies
                </ConsentLink>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-xl border-foreground/25 px-4 font-medium text-foreground"
              onClick={handleDeny}
            >
              Refuser l’analyse
            </Button>
            <Button
              type="button"
              className={cn(
                'min-h-11 rounded-xl px-4',
                'border-[var(--app-action-primary-border)] bg-[var(--app-action-primary-surface)] text-[var(--app-action-primary-text)] hover:bg-app-action-primary-hover hover:text-[var(--app-action-primary-text)] focus-visible:ring-[var(--app-action-primary-ring)]',
              )}
              onClick={handleGrant}
            >
              Autoriser l’analyse
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

function subscribeToAnalyticsConsentChanges(onStoreChange: () => void) {
  window.addEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, onStoreChange);

  return () => {
    window.removeEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, onStoreChange);
  };
}

function getAnalyticsConsentStatusLabel(
  status: (typeof ANALYTICS_CONSENT_STATUSES)[keyof typeof ANALYTICS_CONSENT_STATUSES],
) {
  if (status === ANALYTICS_CONSENT_STATUSES.granted) {
    return 'analyse autorisée';
  }

  if (status === ANALYTICS_CONSENT_STATUSES.denied) {
    return 'analyse refusée';
  }

  return 'aucun choix enregistré';
}

function ConsentLink({
  children,
  href,
}: {
  children: React.ReactNode;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="text-foreground underline underline-offset-4 transition-colors hover:text-accent hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      {children}
    </Link>
  );
}
