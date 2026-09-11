import { act, render, waitFor } from '@testing-library/react';
import { AnalyticsJourney } from './analytics-journey';
import {
  captureAnalyticsEvent,
  getAnalyticsConsentStatus,
  isAnalyticsConfigured,
  initAnalyticsIfConsented,
} from '@/lib/analytics/client';
import {
  captureGoogleAdsSignupConversion,
  initGoogleAdsIfConsented,
} from '@/lib/analytics/google-ads';

jest.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));
jest.mock('@/lib/analytics/client', () => ({
  ANALYTICS_CONSENT_CHANGED_EVENT: 'consent',
  ANALYTICS_JOURNEY_CHANGED_EVENT: 'journey',
  getAnalyticsConsentStatus: jest.fn(),
  initAnalyticsIfConsented: jest.fn(),
  isAnalyticsConfigured: jest.fn(),
  captureAnalyticsEvent: jest.fn(),
}));
jest.mock('@/lib/analytics/google-ads', () => ({
  initGoogleAdsIfConsented: jest.fn(),
  captureGoogleAdsSignupConversion: jest.fn(),
}));

describe('AnalyticsJourney', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getAnalyticsConsentStatus).mockReturnValue('granted');
    jest.mocked(initAnalyticsIfConsented).mockResolvedValue(true);
    jest.mocked(isAnalyticsConfigured).mockReturnValue(true);
    jest.mocked(initGoogleAdsIfConsented).mockReturnValue(true);
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        events: ['signup_completed', 'portfolio_activated', 'private-event'],
      }),
    });
  });
  it('never claims milestones without consent or a working analytics client', async () => {
    jest.mocked(getAnalyticsConsentStatus).mockReturnValue('denied');
    render(<AnalyticsJourney />);
    await act(async () => {});
    expect(fetch).not.toHaveBeenCalled();
    jest.mocked(getAnalyticsConsentStatus).mockReturnValue('granted');
    jest.mocked(initAnalyticsIfConsented).mockResolvedValue(false);
    jest.mocked(initGoogleAdsIfConsented).mockReturnValue(false);
    await act(async () => {
      window.dispatchEvent(new Event('consent'));
    });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('claims by POST and captures only recognized milestone names', async () => {
    render(<AnalyticsJourney />);
    await waitFor(() => expect(captureAnalyticsEvent).toHaveBeenCalledTimes(2));
    expect(fetch).toHaveBeenCalledWith(
      '/api/analytics/journey',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
      }),
    );
    expect(captureAnalyticsEvent).toHaveBeenCalledWith('portfolio_activated');
    expect(captureGoogleAdsSignupConversion).toHaveBeenCalledTimes(1);
    expect(captureGoogleAdsSignupConversion).toHaveBeenCalledWith(true);
  });

  it('claims signup milestones when only Google Ads is configured', async () => {
    jest.mocked(initAnalyticsIfConsented).mockResolvedValue(false);
    jest.mocked(isAnalyticsConfigured).mockReturnValue(false);
    jest.mocked(initGoogleAdsIfConsented).mockReturnValue(true);

    render(<AnalyticsJourney />);

    await waitFor(() =>
      expect(captureGoogleAdsSignupConversion).toHaveBeenCalledWith(true),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not consume milestones while configured PostHog is unavailable', async () => {
    jest.mocked(initAnalyticsIfConsented).mockResolvedValue(false);
    jest.mocked(isAnalyticsConfigured).mockReturnValue(true);
    jest.mocked(initGoogleAdsIfConsented).mockReturnValue(true);

    render(<AnalyticsJourney />);
    await act(async () => {});

    expect(fetch).not.toHaveBeenCalled();
  });
  it('drops pending captures when consent is withdrawn during the request', async () => {
    let resolveResponse!: (value: Response) => void;
    jest.mocked(fetch).mockReturnValue(
      new Promise((resolve) => {
        resolveResponse = resolve;
      }),
    );
    render(<AnalyticsJourney />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    jest.mocked(getAnalyticsConsentStatus).mockReturnValue('denied');
    await act(async () => {
      resolveResponse({
        ok: true,
        json: async () => ({ events: ['signup_completed'] }),
      } as Response);
    });
    expect(captureAnalyticsEvent).not.toHaveBeenCalled();
  });

  it('rechecks when a successful action arrives while the previous request is pending', async () => {
    let resolveResponse!: (value: Response) => void;
    jest.mocked(fetch).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveResponse = resolve;
      }),
    );
    render(<AnalyticsJourney />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    await act(async () => {
      window.dispatchEvent(new Event('journey'));
    });
    await act(async () => {
      resolveResponse({
        ok: true,
        json: async () => ({ events: [] }),
      } as Response);
    });
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  });
});
