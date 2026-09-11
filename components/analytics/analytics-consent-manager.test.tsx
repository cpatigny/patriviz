import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { renderToString } from 'react-dom/server';

import {
  ANALYTICS_CONSENT_COOKIE,
  ANALYTICS_CONSENT_VERSION,
} from '@/lib/analytics/client';
import {
  ANALYTICS_PREFERENCES_EVENT,
  AnalyticsConsentManager,
} from './analytics-consent-manager';

const grantMock = jest.fn();
const denyMock = jest.fn();
const initMock = jest.fn();
const revokeMock = jest.fn();
const toastSuccessMock = jest.fn();
const googleAdsInitMock = jest.fn();
const googleAdsDenyMock = jest.fn();
let statusMock: 'pending' | 'granted' | 'denied' = 'pending';

jest.mock('@/lib/analytics/client', () => ({
  ANALYTICS_CONSENT_COOKIE: 'patriviz_analytics_consent',
  ANALYTICS_CONSENT_CHANGED_EVENT: 'patriviz:analytics-consent-changed',
  ANALYTICS_CONSENT_STATUSES: {
    denied: 'denied',
    granted: 'granted',
    pending: 'pending',
  },
  ANALYTICS_CONSENT_VERSION: 'analytics-consent-v1',
  denyAnalyticsConsent: () => {
    statusMock = 'denied';
    denyMock();
    window.dispatchEvent(new Event('patriviz:analytics-consent-changed'));
  },
  getAnalyticsConsentStatus: () => statusMock,
  grantAnalyticsConsent: () => {
    statusMock = 'granted';
    grantMock();
    window.dispatchEvent(new Event('patriviz:analytics-consent-changed'));
  },
  initAnalyticsIfConsented: () => initMock(),
  revokeAnalyticsConsent: () => {
    statusMock = 'denied';
    revokeMock();
    window.dispatchEvent(new Event('patriviz:analytics-consent-changed'));
  },
}));

jest.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
  },
}));

jest.mock('next/script', () => ({
  __esModule: true,
  default: ({
    id,
    nonce,
    src,
    strategy,
  }: {
    id: string;
    nonce?: string;
    src: string;
    strategy: string;
  }) => (
    <div
      data-testid="next-script"
      data-script-id={id}
      data-nonce={nonce}
      data-src={src}
      data-strategy={strategy}
    />
  ),
}));

jest.mock('@/lib/analytics/google-ads', () => ({
  initGoogleAdsIfConsented: (...args: unknown[]) => googleAdsInitMock(...args),
  denyGoogleAdsConsent: () => googleAdsDenyMock(),
  getGoogleAdsTagSource: () =>
    'https://www.googletagmanager.com/gtag/js?id=AW-18444490956',
}));

describe('AnalyticsConsentManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    googleAdsInitMock.mockReturnValue(true);
    statusMock = 'pending';
    process.env.NEXT_PUBLIC_GOOGLE_ADS_ID = 'AW-18444490956';
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=; Max-Age=0; Path=/`;
  });

  it('renders the consented Google tag through next/script with the CSP nonce', async () => {
    statusMock = 'granted';

    render(<AnalyticsConsentManager nonce="request-nonce" />);

    expect(await screen.findByTestId('next-script')).toHaveAttribute(
      'data-script-id',
      'patriviz-google-ads',
    );
    expect(screen.getByTestId('next-script')).toHaveAttribute(
      'data-nonce',
      'request-nonce',
    );
    expect(screen.getByTestId('next-script')).toHaveAttribute(
      'data-src',
      'https://www.googletagmanager.com/gtag/js?id=AW-18444490956',
    );
    expect(screen.getByTestId('next-script')).toHaveAttribute(
      'data-strategy',
      'afterInteractive',
    );
  });

  it('does not render the Google tag before consent', () => {
    render(<AnalyticsConsentManager nonce="request-nonce" />);

    expect(screen.queryByTestId('next-script')).toBeNull();
  });

  it('shows the banner when consent is pending', async () => {
    render(<AnalyticsConsentManager />);

    expect(
      await screen.findByRole('region', {
        name: 'Choix de confidentialité',
      }),
    ).not.toBeNull();
    expect(
      screen.getByRole('link', { name: 'Politique relative aux cookies' }),
    ).toMatchObject({ href: expect.stringContaining('/cookies-policy') });
    expect(
      screen.getByText(/Ces services peuvent alors utiliser/u),
    ).not.toBeNull();
    expect(screen.getByText(/Google Ads/u)).not.toBeNull();
    expect(
      screen.getByText('Votre choix : aucun choix enregistré'),
    ).not.toBeNull();
  });

  it('includes a pending consent notice in the server-rendered HTML', () => {
    expect(renderToString(<AnalyticsConsentManager />)).toContain(
      'Patriviz utilise des cookies nécessaires au fonctionnement du service.',
    );
  });

  it('grants consent from the banner', async () => {
    render(<AnalyticsConsentManager />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Autoriser l’analyse',
      }),
    );

    expect(grantMock).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(googleAdsInitMock).toHaveBeenCalledWith(true));
    expect(toastSuccessMock).toHaveBeenCalledWith(
      'Préférences de confidentialité enregistrées.',
    );
    expect(
      screen.queryByRole('region', { name: 'Choix de confidentialité' }),
    ).toBeNull();
  });

  it('revokes granted consent when the user refuses later', async () => {
    statusMock = 'granted';
    document.cookie = `${ANALYTICS_CONSENT_COOKIE}=${encodeURIComponent(
      JSON.stringify({ status: 'granted', version: ANALYTICS_CONSENT_VERSION }),
    )}; Path=/`;

    render(<AnalyticsConsentManager />);

    expect(
      screen.queryByRole('region', { name: 'Choix de confidentialité' }),
    ).toBeNull();

    act(() => {
      window.dispatchEvent(new Event(ANALYTICS_PREFERENCES_EVENT));
    });

    expect(
      await screen.findByText('Votre choix : analyse autorisée'),
    ).not.toBeNull();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Refuser l’analyse',
      }),
    );

    expect(revokeMock).toHaveBeenCalledTimes(1);
    expect(googleAdsDenyMock).toHaveBeenCalledTimes(1);
    expect(denyMock).not.toHaveBeenCalled();
    expect(toastSuccessMock).toHaveBeenCalledWith(
      'Préférences de confidentialité enregistrées.',
    );
  });

  it('opens preferences from the global footer event after a denial', async () => {
    statusMock = 'denied';
    render(<AnalyticsConsentManager />);

    expect(
      screen.queryByRole('region', { name: 'Choix de confidentialité' }),
    ).toBeNull();

    act(() => {
      window.dispatchEvent(new Event(ANALYTICS_PREFERENCES_EVENT));
    });

    await waitFor(() => {
      expect(
        screen.getByRole('region', { name: 'Choix de confidentialité' }),
      ).not.toBeNull();
    });
    expect(screen.getByText('Votre choix : analyse refusée')).not.toBeNull();
  });
});
