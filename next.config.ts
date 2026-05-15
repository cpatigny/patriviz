import type { NextConfig } from 'next';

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
  'frame-ancestors': ["'none'"],
  'img-src': ["'self'", 'data:', 'blob:', 'https:'],
  'object-src': ["'none'"],
  'script-src': ["'self'", "'unsafe-inline'"],
  'style-src': ["'self'", "'unsafe-inline'"],
} as const;

/**
 * Builds the app-wide CSP. Production avoids `unsafe-eval`; development keeps
 * the allowances required by Next.js HMR and local tooling.
 *
 * @param nodeEnv Current Node environment.
 * @returns A normalized Content-Security-Policy header value.
 */
export function createContentSecurityPolicy(
  nodeEnv = process.env.NODE_ENV,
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

  return Object.entries(directives)
    .map(([directive, values]) =>
      values.length > 0 ? `${directive} ${values.join(' ')}` : directive,
    )
    .join('; ');
}

export const SECURITY_HEADERS: readonly SecurityHeader[] = [
  {
    key: 'Content-Security-Policy',
    value: createContentSecurityPolicy(),
  },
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

/**
 * Shared Next.js configuration with baseline response hardening headers.
 */
const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [...SECURITY_HEADERS],
      },
    ];
  },
};

export default nextConfig;
