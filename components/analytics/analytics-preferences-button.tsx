'use client';

import { ANALYTICS_PREFERENCES_EVENT } from './analytics-consent-manager';

/**
 * Opens the analytics preferences panel from any persistent navigation surface.
 */
export function AnalyticsPreferencesButton() {
  return (
    <button
      type="button"
      className="text-left font-medium text-foreground transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      onClick={() => {
        window.dispatchEvent(new Event(ANALYTICS_PREFERENCES_EVENT));
      }}
    >
      Gérer mes préférences de confidentialité
    </button>
  );
}
