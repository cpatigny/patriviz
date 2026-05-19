'use client';

/**
 * @fileoverview Client helpers for clearing UI-only sensitive-action return
 * markers after a dialog is closed or completed.
 */

import { SENSITIVE_ACTION_QUERY_PARAM } from '@/lib/constants/sensitive-actions';

/**
 * Removes the sensitive-action query parameter from the current URL without a
 * navigation round-trip.
 */
export function clearSensitiveActionReturnFromUrl() {
  if (typeof window === 'undefined') {
    return;
  }

  const url = new URL(window.location.href);

  if (!url.searchParams.has(SENSITIVE_ACTION_QUERY_PARAM)) {
    return;
  }

  url.searchParams.delete(SENSITIVE_ACTION_QUERY_PARAM);
  window.history.replaceState(
    window.history.state,
    '',
    `${url.pathname}${url.search}${url.hash}`,
  );
}
