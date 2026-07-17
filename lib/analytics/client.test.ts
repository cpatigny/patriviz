jest.mock('posthog-js/dist/module.no-external', () => {
  const mockPosthog = {
    capture: jest.fn(),
    init: jest.fn(),
    opt_in_capturing: jest.fn(),
    opt_out_capturing: jest.fn(),
    reset: jest.fn(),
  };

  return {
    __esModule: true,
    default: mockPosthog,
    mockPosthog,
  };
});

import {
  ANALYTICS_CONSENT_COOKIE,
  ANALYTICS_CONSENT_VERSION,
  ANALYTICS_CALCULATOR_RESULT_STATUSES,
  ANALYTICS_CALCULATOR_TYPES,
  ANALYTICS_ERROR_CATEGORIES,
  ANALYTICS_EVENTS,
  ANALYTICS_IMPORT_KINDS,
  ANALYTICS_ONBOARDING_STEPS,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
  __analyticsTestUtils,
  captureAnalyticsEvent,
  denyAnalyticsConsent,
  getAnalyticsImportKind,
  getAnalyticsConsentStatus,
  grantAnalyticsConsent,
  initAnalyticsIfConsented,
  normalizeAnalyticsPathname,
} from './client';

const { mockPosthog } = jest.requireMock(
  'posthog-js/dist/module.no-external',
) as {
  mockPosthog: {
    capture: jest.Mock;
    init: jest.Mock;
    opt_in_capturing: jest.Mock;
    opt_out_capturing: jest.Mock;
    reset: jest.Mock;
  };
};

describe('analytics client', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    __analyticsTestUtils.resetAnalyticsModuleState();
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_POSTHOG_KEY: 'ph_project_key',
      NEXT_PUBLIC_POSTHOG_HOST: 'https://eu.i.posthog.com',
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('treats missing, invalid, and outdated cookies as pending', () => {
    expect(getAnalyticsConsentStatus()).toBe('pending');

    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=not-json; Path=/`;
    expect(getAnalyticsConsentStatus()).toBe('pending');

    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=${encodeURIComponent(
      JSON.stringify({ version: 'analytics-consent-v0', status: 'granted' }),
    )}; Path=/`;
    expect(getAnalyticsConsentStatus()).toBe('pending');

    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=${encodeURIComponent(
      JSON.stringify({ version: 'analytics-consent-v1', status: 'granted' }),
    )}; Path=/`;
    expect(getAnalyticsConsentStatus()).toBe('pending');
  });

  it('writes URI-encoded current-version consent records', () => {
    grantAnalyticsConsent();

    const grantedCookie = getCookieValue(ANALYTICS_CONSENT_COOKIE);
    expect(grantedCookie).toBe(
      __analyticsTestUtils.getAnalyticsConsentCookieValue('granted'),
    );
    expect(JSON.parse(decodeURIComponent(grantedCookie ?? '{}'))).toEqual({
      status: 'granted',
      version: ANALYTICS_CONSENT_VERSION,
    });
    expect(getAnalyticsConsentStatus()).toBe('granted');
    expect(mockPosthog.init).toHaveBeenCalledTimes(1);
    expect(mockPosthog.init).toHaveBeenCalledWith(
      'ph_project_key',
      expect.objectContaining({
        api_host: 'https://eu.i.posthog.com',
        autocapture: false,
        capture_pageview: false,
        disable_session_recording: true,
        opt_out_capturing_by_default: false,
        opt_out_useragent_filter: false,
      }),
    );

    denyAnalyticsConsent();

    expect(getAnalyticsConsentStatus()).toBe('denied');
    expect(mockPosthog.opt_out_capturing).toHaveBeenCalledTimes(1);
    expect(mockPosthog.reset).toHaveBeenCalledTimes(1);
  });

  it('does not initialize PostHog when the public host is explicitly non-EU', () => {
    process.env.NEXT_PUBLIC_POSTHOG_HOST = 'https://us.i.posthog.com';

    grantAnalyticsConsent();

    expect(mockPosthog.init).not.toHaveBeenCalled();
    expect(mockPosthog.opt_in_capturing).not.toHaveBeenCalled();
  });

  it('uses the EU PostHog host when the public host is omitted', () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_HOST;

    grantAnalyticsConsent();

    expect(mockPosthog.init).toHaveBeenCalledWith(
      'ph_project_key',
      expect.objectContaining({
        api_host: 'https://eu.i.posthog.com',
      }),
    );
  });

  it('does not initialize PostHog when consent is denied', () => {
    denyAnalyticsConsent();
    captureAnalyticsEvent(ANALYTICS_EVENTS.landingViewed, {
      pathname: '/',
      source: ANALYTICS_SOURCES.landing,
    });

    expect(mockPosthog.init).not.toHaveBeenCalled();
    expect(mockPosthog.capture).not.toHaveBeenCalled();
  });

  it('does not initialize PostHog for an outdated granted consent version', () => {
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=${encodeURIComponent(
      JSON.stringify({ version: 'analytics-consent-v0', status: 'granted' }),
    )}; Path=/`;

    expect(getAnalyticsConsentStatus()).toBe('pending');
    expect(initAnalyticsIfConsented()).toBe(false);

    captureAnalyticsEvent(ANALYTICS_EVENTS.landingViewed, {
      pathname: '/',
      source: ANALYTICS_SOURCES.landing,
    });

    expect(mockPosthog.init).not.toHaveBeenCalled();
    expect(mockPosthog.capture).not.toHaveBeenCalled();
  });

  it('captures only allowlisted events and properties after consent', () => {
    grantAnalyticsConsent();
    captureAnalyticsEvent(ANALYTICS_EVENTS.landingViewed, {
      action: ANALYTICS_PUBLIC_ACTIONS.ctaClicked,
      calculator_type: ANALYTICS_CALCULATOR_TYPES.portfolioPerformance,
      destination_pathname: '/calculateur-performance-portefeuille?utm=raw',
      pathname: '/accounts/account_123?utm_source=newsletter#top',
      result_status: ANALYTICS_CALCULATOR_RESULT_STATUSES.complete,
      source: ANALYTICS_SOURCES.landing,
      error_category: ANALYTICS_ERROR_CATEGORIES.unknown,
      onboarding_step: ANALYTICS_ONBOARDING_STEPS.account,
      email: 'person@example.com',
    } as never);

    expect(mockPosthog.capture).toHaveBeenCalledWith(
      'landing_viewed',
      {
        action: 'cta_clicked',
        calculator_type: 'portfolio_performance',
        destination_pathname: '/calculateur-performance-portefeuille',
        error_category: 'unknown',
        onboarding_step: 'account',
        pathname: '/accounts/[accountId]',
        result_status: 'complete',
        source: 'landing',
      },
      {
        send_instantly: true,
        transport: 'fetch',
      },
    );

    __analyticsTestUtils.filterAnalyticsCapture({
      event: 'unknown_event',
      properties: {},
      uuid: 'event-id',
    });

    expect(
      __analyticsTestUtils.filterAnalyticsCapture({
        event: 'unknown_event',
        properties: {},
        uuid: 'event-id',
      }),
    ).toBeNull();
  });

  it('keeps required PostHog internal props while dropping raw URL metadata', () => {
    expect(
      __analyticsTestUtils.filterAnalyticsCapture({
        event: ANALYTICS_EVENTS.landingViewed,
        properties: {
          $current_url: 'https://patriviz.test/accounts/secret?token=value',
          $device_id: 'device-id',
          $host: 'patriviz.test',
          $insert_id: 'insert-id',
          $lib: 'web',
          $lib_version: '1.0.0',
          $referrer: 'https://google.test/?q=pea',
          $session_id: 'session-id',
          distinct_id: 'anonymous-id',
          pathname: '/accounts/account_123?debug=1',
          token: 'project-token',
        },
        uuid: 'event-id',
      })?.properties,
    ).toEqual({
      $device_id: 'device-id',
      $insert_id: 'insert-id',
      $lib: 'web',
      $lib_version: '1.0.0',
      $session_id: 'session-id',
      distinct_id: 'anonymous-id',
      pathname: '/accounts/[accountId]',
      token: 'project-token',
    });
  });

  it('drops non-conforming property values', () => {
    expect(
      __analyticsTestUtils.sanitizeAnalyticsProps({
        error_category: 'raw database failure',
        import_kind: 'TRANSACTIONS_CSV',
        onboarding_step: 'raw form content',
        pathname: '/dashboard?token=secret',
        result_status: 'raw result with user data',
        source: 'newsletter',
      }),
    ).toEqual({
      pathname: '/dashboard',
    });
  });

  it('normalizes pathnames without query, hash, or dynamic identifiers', () => {
    expect(normalizeAnalyticsPathname('/')).toBe('/');
    expect(normalizeAnalyticsPathname('/accounts')).toBe('/accounts');
    expect(
      normalizeAnalyticsPathname('/accounts/clx1234567890abcdef12/imports/abc'),
    ).toBe('/accounts/[accountId]');
    expect(
      normalizeAnalyticsPathname(
        'https://patriviz.com/admin/accounts/user_123456789012345?debug=1',
      ),
    ).toBe('/admin/accounts/[userId]');
  });

  it('maps internal import kinds to analytics enums', () => {
    expect(getAnalyticsImportKind('POSITIONS_CSV')).toBe(
      ANALYTICS_IMPORT_KINDS.positionsCsv,
    );
    expect(getAnalyticsImportKind('TRANSACTIONS_CSV')).toBe(
      ANALYTICS_IMPORT_KINDS.transactionsCsv,
    );
    expect(getAnalyticsImportKind('VALUATIONS_CSV')).toBe(
      ANALYTICS_IMPORT_KINDS.valuationsCsv,
    );
    expect(getAnalyticsImportKind('raw-user-value')).toBeUndefined();
  });
});

function getCookieValue(name: string) {
  const prefix = `${name}=`;

  return (
    document.cookie
      .split(';')
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith(prefix))
      ?.slice(prefix.length) ?? null
  );
}
