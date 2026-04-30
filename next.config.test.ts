import nextConfig, { SECURITY_HEADERS } from './next.config';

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
});
