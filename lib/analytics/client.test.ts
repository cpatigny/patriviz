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
  ANALYTICS_CONSENT_CHANGED_EVENT,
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
import { ACQUISITION_COOKIE, parseAcquisitionCookie } from './acquisition';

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
    document.cookie = `${ACQUISITION_COOKIE}=; Max-Age=0; Path=/`;
    window.history.replaceState({}, '', '/');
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

  it('stores only bounded first-touch campaign labels after consent and clears them on refusal', async () => {
    window.history.replaceState(
      {},
      '',
      '/?utm_source=google&utm_medium=cpc&utm_campaign=excel&gclid=secret',
    );
    await initAnalyticsIfConsented();
    expect(getCookieValue(ACQUISITION_COOKIE)).toBeNull();
    await grantAnalyticsConsent();
    expect(parseAcquisitionCookie(getCookieValue(ACQUISITION_COOKIE))).toEqual({
      campaign_source: 'google',
      campaign_medium: 'cpc',
      campaign_name: 'excel',
    });
    expect(
      decodeURIComponent(getCookieValue(ACQUISITION_COOKIE) ?? ''),
    ).not.toContain('secret');
    window.history.replaceState({}, '', '/login?utm_source=meta');
    await initAnalyticsIfConsented();
    expect(
      parseAcquisitionCookie(getCookieValue(ACQUISITION_COOKIE)),
    ).toHaveProperty('campaign_source', 'google');
    denyAnalyticsConsent();
    expect(getCookieValue(ACQUISITION_COOKIE)).toBeNull();
  });

  it('rejects arbitrary campaign properties even in PostHog before_send', () => {
    expect(
      __analyticsTestUtils.sanitizeAnalyticsProps({
        campaign_source: 'google',
        campaign_name: 'private@example.com',
        campaign_medium: 'cpc',
        gclid: 'secret',
      }),
    ).toEqual({ campaign_source: 'google', campaign_medium: 'cpc' });
  });

  it('writes URI-encoded current-version consent records', async () => {
    await grantAnalyticsConsent();

    const grantedCookie = getCookieValue(ANALYTICS_CONSENT_COOKIE);
    expect(JSON.parse(decodeURIComponent(grantedCookie ?? '{}'))).toEqual({
      status: 'granted',
      version: ANALYTICS_CONSENT_VERSION,
      observationId: expect.any(String),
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

  it('starts a fresh observation cycle after refusal but preserves a reconfirmed grant', async () => {
    await grantAnalyticsConsent();
    const first = getCookieValue(ANALYTICS_CONSENT_COOKIE);
    await grantAnalyticsConsent();
    expect(getCookieValue(ANALYTICS_CONSENT_COOKIE)).toBe(first);
    denyAnalyticsConsent();
    await grantAnalyticsConsent();
    expect(getCookieValue(ANALYTICS_CONSENT_COOKIE)).not.toBe(first);
  });

  it('does not initialize PostHog when the public host is explicitly non-EU', async () => {
    process.env.NEXT_PUBLIC_POSTHOG_HOST = 'https://us.i.posthog.com';

    await grantAnalyticsConsent();

    expect(mockPosthog.init).not.toHaveBeenCalled();
    expect(mockPosthog.opt_in_capturing).not.toHaveBeenCalled();
  });

  it('uses the EU PostHog host when the public host is omitted', async () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_HOST;

    await grantAnalyticsConsent();

    expect(mockPosthog.init).toHaveBeenCalledWith(
      'ph_project_key',
      expect.objectContaining({
        api_host: 'https://eu.i.posthog.com',
      }),
    );
  });

  it('does not initialize PostHog when consent is denied', async () => {
    denyAnalyticsConsent();
    captureAnalyticsEvent(ANALYTICS_EVENTS.landingViewed, {
      pathname: '/',
      source: ANALYTICS_SOURCES.landing,
    });

    expect(mockPosthog.init).not.toHaveBeenCalled();
    expect(mockPosthog.capture).not.toHaveBeenCalled();
  });

  it('does not initialize PostHog for an outdated granted consent version', async () => {
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=${encodeURIComponent(
      JSON.stringify({ version: 'analytics-consent-v0', status: 'granted' }),
    )}; Path=/`;

    expect(getAnalyticsConsentStatus()).toBe('pending');
    expect(await Promise.resolve(initAnalyticsIfConsented())).toBe(false);

    captureAnalyticsEvent(ANALYTICS_EVENTS.landingViewed, {
      pathname: '/',
      source: ANALYTICS_SOURCES.landing,
    });

    expect(mockPosthog.init).not.toHaveBeenCalled();
    expect(mockPosthog.capture).not.toHaveBeenCalled();
  });

  it('captures only allowlisted events and properties after consent', async () => {
    await grantAnalyticsConsent();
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
    await new Promise((resolve) => setTimeout(resolve, 0));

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

  it('fails closed when consent is denied during asynchronous PostHog initialization', async () => {
    let resolveInitialization: () => void = () => undefined;
    mockPosthog.init.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveInitialization = resolve;
        }),
    );

    const initialization = grantAnalyticsConsent();
    await flushAnalyticsOperations();

    expect(mockPosthog.init).toHaveBeenCalledTimes(1);

    denyAnalyticsConsent();
    resolveInitialization();

    await expect(initialization).resolves.toBe(false);
    expect(mockPosthog.opt_in_capturing).not.toHaveBeenCalled();
    expect(mockPosthog.opt_out_capturing).toHaveBeenCalledTimes(1);
    expect(mockPosthog.reset).toHaveBeenCalledTimes(1);
  });

  it.each(['throws', 'rejects'] as const)(
    'fails closed when PostHog init %s',
    async (failureMode) => {
      failPostHogOperation(mockPosthog.init, failureMode, 'init failed');

      await expect(grantAnalyticsConsent()).resolves.toBe(false);

      expect(mockPosthog.opt_in_capturing).not.toHaveBeenCalled();

      await expect(grantAnalyticsConsent()).resolves.toBe(true);
      expect(mockPosthog.init).toHaveBeenCalledTimes(2);
      expect(mockPosthog.opt_in_capturing).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['throws', 'rejects'] as const)(
    'fails closed when PostHog opt-in %s',
    async (failureMode) => {
      failPostHogOperation(
        mockPosthog.opt_in_capturing,
        failureMode,
        'opt-in failed',
      );

      await expect(grantAnalyticsConsent()).resolves.toBe(false);

      expect(mockPosthog.init).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['throws', 'rejects'] as const)(
    'contains PostHog capture when it %s',
    async (failureMode) => {
      await grantAnalyticsConsent();
      failPostHogOperation(mockPosthog.capture, failureMode, 'capture failed');

      expect(() =>
        captureAnalyticsEvent(ANALYTICS_EVENTS.landingViewed, {
          pathname: '/',
          source: ANALYTICS_SOURCES.landing,
        }),
      ).not.toThrow();
      await flushAnalyticsOperations();

      expect(mockPosthog.capture).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    ['opt-out', 'throws'],
    ['opt-out', 'rejects'],
    ['reset', 'throws'],
    ['reset', 'rejects'],
  ] as const)(
    'contains PostHog %s when it %s and completes denial',
    async (operation, failureMode) => {
      await grantAnalyticsConsent();
      const consentChangedListener = jest.fn();
      window.addEventListener(
        ANALYTICS_CONSENT_CHANGED_EVENT,
        consentChangedListener,
      );
      const failingMock =
        operation === 'opt-out'
          ? mockPosthog.opt_out_capturing
          : mockPosthog.reset;
      failPostHogOperation(failingMock, failureMode, `${operation} failed`);

      try {
        expect(() => denyAnalyticsConsent()).not.toThrow();
        await flushAnalyticsOperations();

        expect(getAnalyticsConsentStatus()).toBe('denied');
        expect(consentChangedListener).toHaveBeenCalledTimes(1);
        expect(mockPosthog.opt_out_capturing).toHaveBeenCalledTimes(1);
        expect(mockPosthog.reset).toHaveBeenCalledTimes(1);
      } finally {
        window.removeEventListener(
          ANALYTICS_CONSENT_CHANGED_EVENT,
          consentChangedListener,
        );
      }
    },
  );

  it('loads PostHog only after current-version consent is granted', async () => {
    jest.resetModules();
    const posthogModuleLoadMock = jest.fn();
    const isolatedPosthog = {
      capture: jest.fn(),
      init: jest.fn(),
      opt_in_capturing: jest.fn(),
      opt_out_capturing: jest.fn(),
      reset: jest.fn(),
    };
    jest.doMock('posthog-js/dist/module.no-external', () => {
      posthogModuleLoadMock();
      return { __esModule: true, default: isolatedPosthog };
    });
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;

    const isolatedClient = await import('./client');

    expect(posthogModuleLoadMock).not.toHaveBeenCalled();
    await expect(isolatedClient.initAnalyticsIfConsented()).resolves.toBe(
      false,
    );
    expect(posthogModuleLoadMock).not.toHaveBeenCalled();

    await isolatedClient.grantAnalyticsConsent();

    expect(posthogModuleLoadMock).toHaveBeenCalledTimes(1);
    expect(isolatedPosthog.init).toHaveBeenCalledTimes(1);
    jest.dontMock('posthog-js/dist/module.no-external');
  });

  it('fails closed when the deferred PostHog chunk cannot load', async () => {
    jest.resetModules();
    jest.doMock('posthog-js/dist/module.no-external', () => {
      throw new Error('PostHog chunk unavailable');
    });
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=${encodeURIComponent(
      JSON.stringify({
        status: 'granted',
        version: ANALYTICS_CONSENT_VERSION,
      }),
    )}; Path=/`;

    try {
      const isolatedClient = await import('./client');

      await expect(isolatedClient.initAnalyticsIfConsented()).resolves.toBe(
        false,
      );
      expect(() =>
        isolatedClient.captureAnalyticsEvent(
          isolatedClient.ANALYTICS_EVENTS.landingViewed,
          { pathname: '/', source: isolatedClient.ANALYTICS_SOURCES.landing },
        ),
      ).not.toThrow();
      await new Promise((resolve) => setTimeout(resolve, 0));
    } finally {
      jest.dontMock('posthog-js/dist/module.no-external');
    }
  });
});

function failPostHogOperation(
  operation: jest.Mock,
  failureMode: 'throws' | 'rejects',
  message: string,
) {
  const error = new Error(message);

  if (failureMode === 'throws') {
    operation.mockImplementationOnce(() => {
      throw error;
    });
    return;
  }

  operation.mockRejectedValueOnce(error);
}

async function flushAnalyticsOperations() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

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
