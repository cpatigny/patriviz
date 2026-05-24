import { describe, expect, it, jest } from '@jest/globals';

jest.mock('next/server', () => ({
  NextResponse: class NextResponse {
    readonly body: string;
    readonly headers: Headers;
    readonly status: number;

    constructor(body: string, init: ResponseInit) {
      this.body = body;
      this.headers = new Headers(init.headers);
      this.status = init.status ?? 200;
    }

    async text() {
      return this.body;
    }
  },
}));

describe('createHtmlStatusPageResponse', () => {
  it('returns escaped HTML with merged headers', async () => {
    const { createHtmlStatusPageResponse } = await import('./html-status-page');
    const response = createHtmlStatusPageResponse({
      eyebrow: 'Export <admin>',
      headers: {
        'Cache-Control': 'private, no-store',
        'RateLimit-Limit': '3',
      },
      message: 'Compte "test" indisponible.',
      panel: "Réessayez depuis l'espace Patriviz.",
      status: 429,
      title: "Trop d'essais",
    });

    const body = await response.text();

    expect(body).toContain('Export &lt;admin&gt;');
    expect(body).toContain('Trop d&#39;essais');
    expect(response.status).toBe(429);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('Content-Type')).toBe(
      'text/html; charset=utf-8',
    );
    expect(response.headers.get('RateLimit-Limit')).toBe('3');
  });
});
