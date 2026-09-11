import nextConfig, {
  createContentSecurityPolicy,
  SECURITY_HEADERS,
} from './next.config';

describe('next security config', () => {
  const originalVercelEnv = process.env.VERCEL_ENV;

  afterEach(() => {
    process.env.VERCEL_ENV = originalVercelEnv;
  });

  it('applies the shared security headers to every route', async () => {
    process.env.VERCEL_ENV = 'production';

    const headers = await nextConfig.headers?.();

    expect(headers).toEqual([
      {
        source: '/:path*',
        headers: [...SECURITY_HEADERS],
      },
    ]);
  });

  it('prevents preview deployments from being indexed', async () => {
    process.env.VERCEL_ENV = 'preview';

    const headers = await nextConfig.headers?.();

    expect(headers).toEqual([
      {
        source: '/:path*',
        headers: [
          ...SECURITY_HEADERS,
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow',
          },
        ],
      },
    ]);
  });

  it('keeps production transfer defaults explicit', () => {
    expect(nextConfig.compress).toBe(true);
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it('uses a complete production content security policy', () => {
    const csp = createContentSecurityPolicy(
      'production',
      'nonce-value',
      undefined,
      undefined,
      '',
    );
    const directives = parseContentSecurityPolicy(csp);

    expect(directives).toMatchObject({
      'base-uri': ["'self'"],
      'connect-src': ["'self'"],
      'default-src': ["'self'"],
      'font-src': ["'self'", 'data:'],
      'form-action': ["'self'"],
      'frame-src': ["'self'"],
      'frame-ancestors': ["'none'"],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'object-src': ["'none'"],
      'script-src': ["'self'", "'nonce-nonce-value'", "'strict-dynamic'"],
      'style-src': ["'self'", "'unsafe-inline'"],
      'upgrade-insecure-requests': [],
    });
    expect(directives['script-src']).not.toContain("'unsafe-eval'");
    expect(directives['script-src']).not.toContain("'unsafe-inline'");
    expect(directives['style-src']).not.toContain("'nonce-nonce-value'");
    expect(directives['frame-src']).not.toContain('https://vercel.live');
  });

  it('allows the Vercel live toolbar frame only on preview deployments', () => {
    expect(
      parseContentSecurityPolicy(
        createContentSecurityPolicy(
          'production',
          'nonce-value',
          undefined,
          'preview',
        ),
      )['frame-src'],
    ).toEqual(["'self'", 'https://vercel.live']);

    expect(
      parseContentSecurityPolicy(
        createContentSecurityPolicy(
          'production',
          'nonce-value',
          undefined,
          'production',
        ),
      )['frame-src'],
    ).toEqual(["'self'"]);
  });

  it('relaxes CSP only for local development tooling', () => {
    const directives = parseContentSecurityPolicy(
      createContentSecurityPolicy('development'),
    );

    expect(directives['script-src']).toContain("'unsafe-eval'");
    expect(directives['connect-src']).toEqual(
      expect.arrayContaining([
        "'self'",
        'http://127.0.0.1:*',
        'http://localhost:*',
        'ws:',
      ]),
    );
  });

  it('allows the configured Sentry ingest origin without leaking the full DSN', () => {
    const directives = parseContentSecurityPolicy(
      createContentSecurityPolicy(
        'production',
        undefined,
        'https://public-key@o123456.ingest.sentry.io/123456',
        undefined,
        '',
      ),
    );

    expect(directives['connect-src']).toEqual([
      "'self'",
      'https://o123456.ingest.sentry.io',
    ]);
  });

  it('allows only the configured TLS PostHog origins in connect-src', () => {
    expect(
      parseContentSecurityPolicy(
        createContentSecurityPolicy(
          'production',
          undefined,
          undefined,
          'production',
          'https://eu.i.posthog.com',
        ),
      )['connect-src'],
    ).toEqual([
      "'self'",
      'https://eu.i.posthog.com',
      'https://eu-assets.i.posthog.com',
    ]);

    expect(
      parseContentSecurityPolicy(
        createContentSecurityPolicy(
          'production',
          undefined,
          undefined,
          'production',
          'http://eu.i.posthog.com',
        ),
      )['connect-src'],
    ).toEqual(["'self'"]);

    expect(
      parseContentSecurityPolicy(
        createContentSecurityPolicy(
          'production',
          undefined,
          undefined,
          'production',
          'https://us.i.posthog.com',
        ),
      )['connect-src'],
    ).toEqual(["'self'"]);
  });

  it('does not add arbitrary PostHog origins for unknown hosts', () => {
    expect(
      parseContentSecurityPolicy(
        createContentSecurityPolicy(
          'production',
          undefined,
          undefined,
          'production',
          'https://analytics.example.com',
        ),
      )['connect-src'],
    ).toEqual(["'self'"]);
  });

  it('allows Google Ads tag origins only for a valid configured Ads ID', () => {
    const enabled = parseContentSecurityPolicy(
      createContentSecurityPolicy(
        'production',
        undefined,
        undefined,
        'production',
        '',
        'AW-18444490956',
        'sF6CCK7D1PQcEMyxgtlE',
      ),
    );

    expect(enabled['script-src']).toEqual(
      expect.arrayContaining([
        'https://www.googletagmanager.com',
        'https://www.googleadservices.com',
      ]),
    );
    expect(enabled['connect-src']).toEqual(
      expect.arrayContaining([
        'https://www.googletagmanager.com',
        'https://googleads.g.doubleclick.net',
        'https://www.google.com',
        'https://www.google.fr',
      ]),
    );
    expect(enabled['frame-src']).toContain('https://www.googletagmanager.com');

    const disabled = parseContentSecurityPolicy(
      createContentSecurityPolicy(
        'production',
        undefined,
        undefined,
        'production',
        '',
        'invalid-id',
        'sF6CCK7D1PQcEMyxgtlE',
      ),
    );
    expect(disabled['script-src']).toEqual(["'self'"]);
    expect(disabled['connect-src']).toEqual(["'self'"]);
    expect(disabled['frame-src']).toEqual(["'self'"]);
  });

  it('ignores invalid or non-TLS Sentry DSNs in the CSP', () => {
    expect(
      parseContentSecurityPolicy(
        createContentSecurityPolicy(
          'production',
          undefined,
          'not-a-url',
          undefined,
          '',
        ),
      )['connect-src'],
    ).toEqual(["'self'"]);

    expect(
      parseContentSecurityPolicy(
        createContentSecurityPolicy(
          'production',
          undefined,
          'http://public-key@o123456.ingest.sentry.io/123456',
          undefined,
          '',
        ),
      )['connect-src'],
    ).toEqual(["'self'"]);
  });
});

function parseContentSecurityPolicy(value: string) {
  return Object.fromEntries(
    value.split('; ').map((directive) => {
      const [name, ...tokens] = directive.split(' ');

      return [name, tokens];
    }),
  );
}
