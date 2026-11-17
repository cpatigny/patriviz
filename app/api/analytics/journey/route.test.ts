/** @jest-environment node */
import { NextRequest } from 'next/server';

describe('retired analytics journey endpoint', () => {
  it('refuses requests even with a historical consent cookie', async () => {
    const { POST } = await import('./route');
    const request = new NextRequest(
      'https://patriviz.test/api/analytics/journey',
      {
        method: 'POST',
        headers: {
          cookie: 'patriviz_analytics_consent=granted',
          origin: 'https://patriviz.test',
        },
      },
    );

    const response = POST(request);
    expect(response.status).toBe(410);
    expect(response.headers.get('cache-control')).toContain('no-store');
  });
});
