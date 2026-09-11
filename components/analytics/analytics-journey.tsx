'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  ANALYTICS_CONSENT_CHANGED_EVENT,
  ANALYTICS_JOURNEY_CHANGED_EVENT,
  captureAnalyticsEvent,
  getAnalyticsConsentStatus,
  isAnalyticsConfigured,
  initAnalyticsIfConsented,
} from '@/lib/analytics/client';
import {
  captureGoogleAdsSignupConversion,
  initGoogleAdsIfConsented,
} from '@/lib/analytics/google-ads';
import { APP_ROUTES } from '@/lib/constants/routes';

let pendingClaim: Promise<void> | null = null;
let recheckRequested = false;

/** Checks persisted milestones after consent, navigation and successful portfolio actions. */
export function AnalyticsJourney() {
  const pathname = usePathname();
  useEffect(() => {
    const check = () => {
      void claimMilestones();
    };
    check();
    window.addEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, check);
    window.addEventListener(ANALYTICS_JOURNEY_CHANGED_EVENT, check);
    window.addEventListener('focus', check);
    // Stripe may deliver its webhook shortly after the checkout return.
    const retry =
      pathname === APP_ROUTES.settingsBilling
        ? window.setTimeout(check, 5000)
        : undefined;
    return () => {
      window.removeEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, check);
      window.removeEventListener(ANALYTICS_JOURNEY_CHANGED_EVENT, check);
      window.removeEventListener('focus', check);
      window.clearTimeout(retry);
    };
  }, [pathname]);
  return null;
}

async function claimMilestones() {
  if (pendingClaim) {
    recheckRequested = true;
    return pendingClaim;
  }
  pendingClaim = captureMilestones().finally(() => {
    pendingClaim = null;
    if (recheckRequested) {
      recheckRequested = false;
      void claimMilestones();
    }
  });
  return pendingClaim;
}

async function captureMilestones() {
  try {
    if (getAnalyticsConsentStatus() !== 'granted') return;
    const [postHogReady, googleAdsReady] = await Promise.all([
      initAnalyticsIfConsented(),
      Promise.resolve(initGoogleAdsIfConsented(true)),
    ]);
    if (isAnalyticsConfigured() && !postHogReady) return;
    if (!postHogReady && !googleAdsReady) return;
    if (getAnalyticsConsentStatus() !== 'granted') return;
    const response = await fetch(APP_ROUTES.analyticsJourney, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!response.ok || getAnalyticsConsentStatus() !== 'granted') return;
    const body: unknown = await response.json();
    captureResponseEvents(body, postHogReady, googleAdsReady);
  } catch {
    // Optional measurement must never interrupt the product journey.
  }
}

function captureResponseEvents(
  body: unknown,
  postHogReady: boolean,
  googleAdsReady: boolean,
) {
  if (
    !body ||
    typeof body !== 'object' ||
    !('events' in body) ||
    !Array.isArray(body.events)
  )
    return;
  if (getAnalyticsConsentStatus() !== 'granted') return;
  for (const event of body.events) {
    if (!isAnalyticsJourneyEvent(event)) continue;
    if (postHogReady) captureAnalyticsEvent(event);
    if (googleAdsReady && event === 'signup_completed') {
      captureGoogleAdsSignupConversion(true);
    }
  }
}

function isAnalyticsJourneyEvent(
  event: unknown,
): event is 'signup_completed' | 'portfolio_activated' | 'subscription_paid' {
  return (
    event === 'signup_completed' ||
    event === 'portfolio_activated' ||
    event === 'subscription_paid'
  );
}
