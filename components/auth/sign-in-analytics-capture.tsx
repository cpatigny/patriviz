'use client';

/**
 * @fileoverview Client-side analytics listener for server-action sign-in forms.
 */

import { useEffect } from 'react';

import {
  ANALYTICS_EVENTS,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
  captureAnalyticsEvent,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

/**
 * Captures the public Google sign-in button click without reading form fields
 * or query parameters.
 */
export function SignInAnalyticsCapture() {
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target;

      if (!(target instanceof Element)) {
        return;
      }

      if (!target.closest('.auth-provider-button')) {
        return;
      }

      captureAnalyticsEvent(ANALYTICS_EVENTS.publicActionClicked, {
        action: ANALYTICS_PUBLIC_ACTIONS.loginStarted,
        destination_pathname: APP_ROUTES.dashboard,
        pathname: APP_ROUTES.login,
        source: ANALYTICS_SOURCES.login,
      });
    };

    document.addEventListener('click', handleClick, { capture: true });

    return () => {
      document.removeEventListener('click', handleClick, { capture: true });
    };
  }, []);

  return null;
}
