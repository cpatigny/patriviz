'use client';

import Script from 'next/script';

import {
  getGoogleAdsTagSource,
  initGoogleAdsIfConsented,
} from '@/lib/analytics/google-ads';

/** Loads the nonce-authorized Google tag only after explicit consent. */
export function GoogleAdsTag({
  consentGranted,
  nonce,
}: {
  consentGranted: boolean;
  nonce?: string | undefined;
}) {
  const source = getGoogleAdsTagSource();

  if (!consentGranted || !source) return null;

  return (
    <Script
      id="patriviz-google-ads"
      src={source}
      strategy="afterInteractive"
      nonce={nonce}
      data-patriviz-google-ads=""
      onReady={() => {
        initGoogleAdsIfConsented(true);
      }}
    />
  );
}
