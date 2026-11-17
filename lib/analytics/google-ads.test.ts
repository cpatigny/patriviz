import {
  __googleAdsTestUtils,
  captureGoogleAdsSignupConversion,
  denyGoogleAdsConsent,
  getGoogleAdsTagSource,
  initGoogleAdsIfConsented,
} from './google-ads';

type GoogleTagWindow = Window & {
  dataLayer?: IArguments[];
  gtag?: (...args: unknown[]) => void;
};

describe('Google Ads conversion measurement', () => {
  const originalId = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
  const originalLabel =
    process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_CONVERSION_LABEL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_LEGACY_ADS_ENABLED = 'true';
    process.env.NEXT_PUBLIC_GOOGLE_ADS_ID = 'AW-18444490956';
    process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_CONVERSION_LABEL =
      'sF6CCK7D1PQcEMyxgtlE';
    __googleAdsTestUtils.reset();
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_LEGACY_ADS_ENABLED;
    restoreEnvironmentVariable('NEXT_PUBLIC_GOOGLE_ADS_ID', originalId);
    restoreEnvironmentVariable(
      'NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_CONVERSION_LABEL',
      originalLabel,
    );
    __googleAdsTestUtils.reset();
  });

  it('does nothing without explicit consent or complete valid configuration', () => {
    expect(initGoogleAdsIfConsented(false)).toBe(false);
    process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_CONVERSION_LABEL = '';
    expect(initGoogleAdsIfConsented(true)).toBe(false);

    process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_CONVERSION_LABEL =
      'invalid label';
    expect(initGoogleAdsIfConsented(true)).toBe(false);
  });

  it('loads the consented Google tag with the active CSP nonce', () => {
    const trustedScript = document.createElement('script');
    trustedScript.nonce = 'request-nonce';
    document.head.append(trustedScript);

    expect(initGoogleAdsIfConsented(true, 'request-nonce')).toBe(true);
    expect(initGoogleAdsIfConsented(true)).toBe(true);

    const googleTagScript = document.querySelector<HTMLScriptElement>(
      'script[data-patriviz-google-ads]',
    );
    expect(googleTagScript).not.toBeNull();
    expect(googleTagScript?.nonce).toBe('request-nonce');
    expect(googleTagScript?.async).toBe(true);
    expect(googleTagScript?.src).toBe(
      'https://www.googletagmanager.com/gtag/js?id=AW-18444490956',
    );
    expect(
      document.querySelectorAll('script[data-patriviz-google-ads]'),
    ).toHaveLength(1);
    const dataLayer = (window as GoogleTagWindow).dataLayer ?? [];
    expect(Array.isArray(dataLayer[0])).toBe(false);
    expect(dataLayer.map((command) => Array.from(command))).toEqual(
      expect.arrayContaining([
        [
          'consent',
          'default',
          {
            ad_personalization: 'denied',
            ad_storage: 'denied',
            ad_user_data: 'denied',
            analytics_storage: 'denied',
          },
        ],
        [
          'consent',
          'update',
          expect.objectContaining({
            ad_personalization: 'denied',
            ad_storage: 'granted',
            ad_user_data: 'granted',
            analytics_storage: 'denied',
          }),
        ],
        [
          'config',
          'AW-18444490956',
          expect.objectContaining({ allow_ad_personalization_signals: false }),
        ],
      ]),
    );
    expect(getGoogleAdsTagSource()).toBe(
      'https://www.googletagmanager.com/gtag/js?id=AW-18444490956',
    );
  });

  it('sends the approved signup conversion without personal data', () => {
    expect(captureGoogleAdsSignupConversion(true)).toBe(true);

    expect(
      (window as GoogleTagWindow).dataLayer?.map((command) =>
        Array.from(command),
      ),
    ).toContainEqual([
      'event',
      'conversion',
      {
        currency: 'EUR',
        send_to: 'AW-18444490956/sF6CCK7D1PQcEMyxgtlE',
        value: 1,
      },
    ]);
  });

  it('updates Google consent to denied after a withdrawal', () => {
    initGoogleAdsIfConsented(true);
    denyGoogleAdsConsent();

    expect(
      (window as GoogleTagWindow).dataLayer?.map((command) =>
        Array.from(command),
      ),
    ).toContainEqual([
      'consent',
      'update',
      {
        ad_personalization: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        analytics_storage: 'denied',
      },
    ]);

    initGoogleAdsIfConsented(true);
    expect(
      Array.from((window as GoogleTagWindow).dataLayer?.at(-1) ?? []),
    ).toEqual([
      'consent',
      'update',
      expect.objectContaining({
        ad_storage: 'granted',
        ad_user_data: 'granted',
      }),
    ]);
  });
});

function restoreEnvironmentVariable(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
