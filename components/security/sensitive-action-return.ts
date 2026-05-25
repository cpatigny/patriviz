'use client';

/**
 * @fileoverview Client helpers for clearing UI-only sensitive-action return
 * markers after a dialog is closed or completed.
 */

import { SENSITIVE_ACTION_QUERY_PARAM } from '@/lib/constants/sensitive-actions';
import {
  getBrowserLocation,
  replaceBrowserHistoryState,
} from '@/lib/browser/browser-apis';

/**
 * Removes the sensitive-action query parameter from the current URL without a
 * navigation round-trip.
 */
export function clearSensitiveActionReturnFromUrl() {
  const location = getBrowserLocation();

  if (!location) {
    return;
  }

  const url = new URL(location.href);

  if (!url.searchParams.has(SENSITIVE_ACTION_QUERY_PARAM)) {
    return;
  }

  url.searchParams.delete(SENSITIVE_ACTION_QUERY_PARAM);
  replaceBrowserHistoryState(`${url.pathname}${url.search}${url.hash}`);
}
