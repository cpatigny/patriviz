import type { NextConfig } from 'next';
import { withSentryConfig } from '@sentry/nextjs';

type SecurityHeader = {
  key: string;
  value: string;
};

const REQUIRED_CSP_DIRECTIVES = {
  'base-uri': ["'self'"],
  'connect-src': ["'self'"],
  'default-src': ["'self'"],
  'font-src': ["'self'", 'data:'],
  'form-action': ["'self'"],
  'frame-src': ["'self'"],
  'frame-ancestors': ["'none'"],
  'img-src': ["'self'", 'data:', 'blob:', 'https:'],
  'object-src': ["'none'"],
  'script-src': ["'self'"],
  'style-src': ["'self'"],
} as const;

const VERCEL_LIVE_ORIGIN = 'https://vercel.live';
const POSTHOG_EU_INGEST_ORIGIN = 'https://eu.i.posthog.com';
const POSTHOG_EU_ASSET_ORIGIN = 'https://eu-assets.i.posthog.com';
const GOOGLE_ADS_SCRIPT_ORIGINS = [
  'https://www.googletagmanager.com',
  'https://www.googleadservices.com',
  'https://www.google.com',
  'https://pagead2.googlesyndication.com',
  'https://googleads.g.doubleclick.net',
] as const;
const GOOGLE_ADS_CONNECT_ORIGINS = [
  'https://www.googletagmanager.com',
  'https://pagead2.googlesyndication.com',
  'https://www.googleadservices.com',
  'https://googleads.g.doubleclick.net',
  'https://ad.doubleclick.net',
  'https://www.google.com',
  'https://google.com',
  'https://www.google.fr',
  'https://google.fr',
] as const;

const PREVIEW_ROBOTS_HEADER: SecurityHeader = {
  key: 'X-Robots-Tag',
  value: 'noindex, nofollow',
};

/**
 * Builds the app-wide CSP. Production keeps scripts nonce-backed. Styles keep
 * `unsafe-inline` without a nonce because browsers ignore `unsafe-inline` when
 * a style nonce is also present, and Next.js, Recharts, and dynamic UI
 * measurements rely on style attributes that cannot be nonce-covered.
 *
 * @param nodeEnv Current Node environment.
 * @param nonce Request nonce used by Next.js to authorize inline scripts.
 * @param sentryDsn Browser Sentry DSN used to derive the ingest origin.
 * @param vercelEnv Current Vercel deployment environment.
 * @param posthogHost Optional PostHog host allowed by the analytics policy.
 * @param googleAdsId Optional public Google Ads destination ID.
 * @param googleAdsSignupLabel Optional public signup conversion label.
 * @returns A normalized Content-Security-Policy header value.
 */
export function createContentSecurityPolicy(
  nodeEnv = process.env.NODE_ENV,
  nonce?: string,
  sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN,
  vercelEnv = process.env.VERCEL_ENV,
  posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST ??
    POSTHOG_EU_INGEST_ORIGIN,
  googleAdsId?: string,
  googleAdsSignupLabel?: string,
): string {
  const directives: Record<string, string[]> = Object.fromEntries(
    Object.entries(REQUIRED_CSP_DIRECTIVES).map(([key, values]) => [
      key,
      [...values],
    ]),
  );

  if (nodeEnv === 'development') {
    directives['connect-src']?.push(
      'http://127.0.0.1:*',
      'http://localhost:*',
      'ws:',
    );
    directives['script-src']?.push("'unsafe-eval'");
  } else {
    directives['upgrade-insecure-requests'] = [];
  }

  if (nonce) {
    directives['script-src']?.push(`'nonce-${nonce}'`, "'strict-dynamic'");
    directives['style-src']?.push("'unsafe-inline'");
  }

  applyOptionalConnectSource(directives, sentryDsn);
  applyPostHogConnectSources(directives, posthogHost);
  applyGoogleAdsSources(
    directives,
    resolveGoogleAdsEnvironmentValue(
      googleAdsId,
      process.env.NEXT_PUBLIC_GOOGLE_ADS_ID,
    ),
    resolveGoogleAdsEnvironmentValue(
      googleAdsSignupLabel,
      process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_CONVERSION_LABEL,
    ),
  );
  applyPreviewFrameSources(directives, vercelEnv);

  return Object.entries(directives)
    .map(([directive, values]) =>
      values.length > 0 ? `${directive} ${values.join(' ')}` : directive,
    )
    .join('; ');
}

function resolveGoogleAdsEnvironmentValue(
  providedValue: string | undefined,
  environmentValue: string | undefined,
) {
  return providedValue === undefined ? environmentValue : providedValue;
}

function applyGoogleAdsSources(
  directives: Record<string, string[]>,
  googleAdsId?: string,
  googleAdsSignupLabel?: string,
) {
  if (
    !googleAdsId ||
    !googleAdsSignupLabel ||
    !/^AW-\d+$/u.test(googleAdsId.trim()) ||
    !/^[A-Za-z0-9_-]+$/u.test(googleAdsSignupLabel.trim())
  )
    return;
  directives['script-src']?.push(...GOOGLE_ADS_SCRIPT_ORIGINS);
  directives['connect-src']?.push(...GOOGLE_ADS_CONNECT_ORIGINS);
  directives['frame-src']?.push('https://www.googletagmanager.com');
}

function applyPreviewFrameSources(
  directives: Record<string, string[]>,
  vercelEnv?: string,
) {
  if (vercelEnv !== 'preview') {
    return;
  }

  directives['frame-src']?.push(VERCEL_LIVE_ORIGIN);
}

function applyOptionalConnectSource(
  directives: Record<string, string[]>,
  value?: string,
) {
  const origin = getHttpsOrigin(value);

  if (origin) {
    directives['connect-src']?.push(origin);
  }
}

function applyPostHogConnectSources(
  directives: Record<string, string[]>,
  value?: string,
) {
  const origin = getHttpsOrigin(value);

  if (origin !== POSTHOG_EU_INGEST_ORIGIN) {
    return;
  }

  directives['connect-src']?.push(
    POSTHOG_EU_INGEST_ORIGIN,
    POSTHOG_EU_ASSET_ORIGIN,
  );
}

function getHttpsOrigin(value?: string) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);

    return url.protocol === 'https:' ? url.origin : null;
  } catch {
    return null;
  }
}

export const SECURITY_HEADERS: readonly SecurityHeader[] = [
  {
    key: 'Cross-Origin-Opener-Policy',
    value: 'same-origin',
  },
  {
    key: 'Cross-Origin-Resource-Policy',
    value: 'same-site',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), geolocation=(), microphone=()',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
] as const;

function getApplicationHeaders(vercelEnv = process.env.VERCEL_ENV) {
  if (vercelEnv !== 'preview') {
    return [...SECURITY_HEADERS];
  }

  return [...SECURITY_HEADERS, PREVIEW_ROBOTS_HEADER];
}

/**
 * Shared Next.js configuration with baseline response hardening headers.
 */
const nextConfig: NextConfig = {
  compress: true,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: getApplicationHeaders(),
      },
    ];
  },
  poweredByHeader: false,
};

export default withSentryConfig(nextConfig, {
  routeManifestInjection: false,
  silent: true,
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
  suppressOnRouterTransitionStartWarning: true,
  telemetry: false,
  webpack: {
    automaticVercelMonitors: false,
    reactComponentAnnotation: {
      enabled: false,
    },
    treeshake: {
      removeDebugLogging: true,
      removeTracing: true,
    },
  },
});
