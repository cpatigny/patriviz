'use client';

import { useEffect } from 'react';

import {
  ANALYTICS_CONSENT_CHANGED_EVENT,
  captureAnalyticsEvent,
  normalizeAnalyticsPathname,
} from '@/lib/analytics/client';

type AnalyticsPageViewProps = {
  event: 'landing_viewed' | 'seo_page_viewed';
  pathname: string;
  source: 'landing' | 'seo';
};

/**
 * Captures a consent-gated public page view with a normalized pathname.
 */
export function AnalyticsPageView({
  event,
  pathname,
  source,
}: AnalyticsPageViewProps) {
  useEffect(() => {
    const capturePageView = () => {
      captureAnalyticsEvent(event, {
        pathname: normalizeAnalyticsPathname(pathname),
        source,
      });
    };

    capturePageView();

    window.addEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, capturePageView);

    return () => {
      window.removeEventListener(
        ANALYTICS_CONSENT_CHANGED_EVENT,
        capturePageView,
      );
    };
  }, [event, pathname, source]);

  return null;
}
