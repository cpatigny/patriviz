import nextConfig, {
  createContentSecurityPolicy,
  SECURITY_HEADERS,
} from './next.config';

describe('next security config', () => {
  it('applies the shared security headers to every route', async () => {
    const headers = await nextConfig.headers?.();

    expect(headers).toEqual([
      {
        source: '/:path*',
        headers: [...SECURITY_HEADERS],
      },
    ]);
  });

  it('uses a complete production content security policy', () => {
    const csp = createContentSecurityPolicy('production', 'nonce-value');
    const directives = parseContentSecurityPolicy(csp);

    expect(directives).toMatchObject({
      'base-uri': ["'self'"],
      'connect-src': ["'self'"],
      'default-src': ["'self'"],
      'font-src': ["'self'", 'data:'],
      'form-action': ["'self'"],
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
});

function parseContentSecurityPolicy(value: string) {
  return Object.fromEntries(
    value.split('; ').map((directive) => {
      const [name, ...tokens] = directive.split(' ');

      return [name, tokens];
    }),
  );
}
