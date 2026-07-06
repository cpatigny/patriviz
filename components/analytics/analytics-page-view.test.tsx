import { render } from '@testing-library/react';

import { AnalyticsPageView } from './analytics-page-view';

const captureAnalyticsEventMock = jest.fn();

jest.mock('@/lib/analytics/client', () => ({
  ANALYTICS_CONSENT_CHANGED_EVENT: 'patriviz:analytics-consent-changed',
  captureAnalyticsEvent: (...args: unknown[]) =>
    captureAnalyticsEventMock(...args),
  normalizeAnalyticsPathname: (pathname: string) => pathname.split('?')[0],
}));

describe('AnalyticsPageView', () => {
  beforeEach(() => {
    captureAnalyticsEventMock.mockClear();
  });

  it('captures the page view again when analytics consent changes', () => {
    render(
      <AnalyticsPageView
        event="landing_viewed"
        pathname="/?utm_source=test"
        source="landing"
      />,
    );

    expect(captureAnalyticsEventMock).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event('patriviz:analytics-consent-changed'));

    expect(captureAnalyticsEventMock).toHaveBeenCalledTimes(2);
    expect(captureAnalyticsEventMock).toHaveBeenLastCalledWith(
      'landing_viewed',
      {
        pathname: '/',
        source: 'landing',
      },
    );
  });
});
