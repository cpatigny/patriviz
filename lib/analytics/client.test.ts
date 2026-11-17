import {
  ANALYTICS_EVENTS,
  captureAnalyticsEvent,
  getAnalyticsImportKind,
  normalizeAnalyticsPathname,
} from './client';

describe('retired product analytics', () => {
  it('does not create analytics cookies or send events from historical call sites', () => {
    const before = document.cookie;
    const originalFetch = globalThis.fetch;
    const fetchMock = jest.fn();
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: fetchMock,
    });
    try {
      captureAnalyticsEvent(ANALYTICS_EVENTS.accountAdded, {
        pathname: '/accounts/private-id',
      });
      expect(document.cookie).toBe(before);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(globalThis, 'fetch', {
        configurable: true,
        value: originalFetch,
      });
    }
  });

  it('keeps compatibility helpers for old UI call sites', () => {
    expect(normalizeAnalyticsPathname('/accounts/secret?utm_source=old')).toBe(
      '/accounts/[accountId]',
    );
    expect(getAnalyticsImportKind('POSITIONS_CSV')).toBeDefined();
  });
});
