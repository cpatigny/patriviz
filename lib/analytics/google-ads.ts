/**
 * @fileoverview Consent-gated Google Ads signup conversion measurement.
 */

const GOOGLE_TAG_SCRIPT_ORIGIN = 'https://www.googletagmanager.com';
const GOOGLE_ADS_ID_PATTERN = /^AW-\d+$/u;
const GOOGLE_ADS_LABEL_PATTERN = /^[A-Za-z0-9_-]+$/u;

type GoogleTagArguments = [command: string, ...parameters: unknown[]];
type GoogleTagWindow = Window & {
  dataLayer?: GoogleTagArguments[];
  gtag?: (...args: GoogleTagArguments) => void;
};

let initialized = false;
let googleConsentDefaultsSet = false;
let googleConsentGranted = false;

/**
 * Loads and configures the Google tag after explicit analytics consent.
 *
 * @param consentGranted Whether the current consent version was explicitly granted.
 * @returns True when complete Google Ads configuration is available.
 */
export function initGoogleAdsIfConsented(consentGranted: boolean): boolean {
  const configuration = getGoogleAdsConfiguration();
  if (!consentGranted || !configuration || typeof window === 'undefined') {
    return false;
  }

  const googleTag = getGoogleTag();
  if (!googleConsentDefaultsSet) {
    googleTag('consent', 'default', {
      ad_personalization: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      analytics_storage: 'denied',
    });
    googleConsentDefaultsSet = true;
  }
  if (!googleConsentGranted) {
    googleTag('consent', 'update', {
      ad_personalization: 'denied',
      ad_storage: 'granted',
      ad_user_data: 'granted',
      analytics_storage: 'denied',
    });
    googleConsentGranted = true;
  }
  if (initialized) return true;

  googleTag('js', new Date());
  googleTag('config', configuration.id, {
    allow_ad_personalization_signals: false,
  });
  initialized = true;
  return true;
}

/**
 * Returns the validated Google tag source rendered by the consent manager.
 *
 * @returns The Google tag URL when the Ads configuration is complete.
 */
export function getGoogleAdsTagSource(): string | null {
  const configuration = getGoogleAdsConfiguration();
  if (!configuration) return null;

  return `${GOOGLE_TAG_SCRIPT_ORIGIN}/gtag/js?id=${encodeURIComponent(configuration.id)}`;
}

/**
 * Reports the already-deduplicated successful signup milestone to Google Ads.
 *
 * @param consentGranted Whether the current consent version is still granted.
 * @returns True when the conversion was queued for delivery.
 */
export function captureGoogleAdsSignupConversion(
  consentGranted: boolean,
): boolean {
  const configuration = getGoogleAdsConfiguration();
  if (
    !configuration ||
    !initGoogleAdsIfConsented(consentGranted) ||
    typeof window === 'undefined'
  ) {
    return false;
  }

  getGoogleTag()('event', 'conversion', {
    currency: 'EUR',
    send_to: `${configuration.id}/${configuration.signupLabel}`,
    value: 1,
  });
  return true;
}

/** Stops future Google Ads storage and measurement after consent withdrawal. */
export function denyGoogleAdsConsent(): void {
  if (typeof window === 'undefined') return;
  const googleTagWindow = window as GoogleTagWindow;
  if (!googleTagWindow.gtag && !googleTagWindow.dataLayer) return;

  getGoogleTag()('consent', 'update', {
    ad_personalization: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    analytics_storage: 'denied',
  });
  googleConsentGranted = false;
}

function getGoogleAdsConfiguration() {
  const id = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID?.trim();
  const signupLabel =
    process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_CONVERSION_LABEL?.trim();

  if (
    !id ||
    !signupLabel ||
    !GOOGLE_ADS_ID_PATTERN.test(id) ||
    !GOOGLE_ADS_LABEL_PATTERN.test(signupLabel)
  ) {
    return null;
  }

  return { id, signupLabel };
}

function getGoogleTag() {
  const googleTagWindow = window as GoogleTagWindow;
  googleTagWindow.dataLayer ??= [];
  googleTagWindow.gtag ??= (...args: GoogleTagArguments) => {
    googleTagWindow.dataLayer?.push(args);
  };
  return googleTagWindow.gtag;
}

export const __googleAdsTestUtils = {
  reset() {
    initialized = false;
    googleConsentDefaultsSet = false;
    googleConsentGranted = false;
    if (typeof window === 'undefined') return;
    const googleTagWindow = window as GoogleTagWindow;
    delete googleTagWindow.dataLayer;
    delete googleTagWindow.gtag;
  },
};
