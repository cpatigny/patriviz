import { expect, test } from '@playwright/test';

import { APP_ROUTES, getDemoAccountRoute } from '../../lib/constants/routes';

const AUTH_COOKIE_PATTERN =
  /authjs\.(?:callback-url|csrf-token|session-token)/u;
const PRIVATE_DYNAMIC_CACHE_CONTROL =
  'private, no-cache, no-store, max-age=0, must-revalidate';

test('the initial home document stays anonymous while retaining nonce CSP', async ({
  request,
}) => {
  const response = await request.get(APP_ROUTES.home);

  expect(response.status()).toBe(200);
  expect(response.headers()['set-cookie'] ?? '').not.toMatch(
    AUTH_COOKIE_PATTERN,
  );
  expect(response.headers()['cache-control']).toBe(
    PRIVATE_DYNAMIC_CACHE_CONTROL,
  );
  expect(response.headers()['content-security-policy']).toContain(
    "'strict-dynamic'",
  );
  expect(response.headers()['x-nonce']).toBeTruthy();
});

test('public pages and protected redirects expose site-wide noindex headers', async ({
  request,
}) => {
  for (const pathname of [
    '/',
    '/terms',
    '/privacy-policy',
    '/demo',
    '/demo/comptes',
    '/dashboard',
  ]) {
    const response = await request.get(pathname, { maxRedirects: 0 });
    expect(response.headers()['x-robots-tag'], pathname).toBe(
      'noindex, nofollow',
    );
  }
});

for (const pathname of [
  '/icon.svg',
  '/manifest.webmanifest',
  '/opengraph-image.png',
]) {
  test(`static metadata ${pathname} bypasses Auth.js and remains publicly cacheable`, async ({
    request,
  }) => {
    const response = await request.get(pathname);

    expect(response.status()).toBe(200);
    expect(response.headers()['set-cookie'] ?? '').not.toMatch(
      AUTH_COOKIE_PATTERN,
    );
    expect(response.headers()['cache-control']).toContain('public');
  });
}

test('all useful links restored to the private footer require sign-in', async ({
  request,
}) => {
  const privateFooterPaths = [
    '/suivi-patrimoine',
    '/suivi-patrimoine-manuel',
    '/suivi-patrimoine-sans-connexion-bancaire',
    '/alternative-excel-suivi-patrimoine',
    '/methode-calculs',
    '/tableau-de-bord-patrimoine',
    '/suivi-portefeuille-bourse',
    '/suivi-pea',
    '/suivi-assurance-vie',
    '/suivi-cto',
    '/import-csv-portefeuille',
    '/suivi-plus-values',
    '/outils',
    '/calculateur-performance-portefeuille',
    '/calculateur-modified-dietz',
    '/calculateur-tri-portefeuille',
    '/calculateur-twr',
    '/a-propos',
    '/support',
  ];

  for (const pathname of privateFooterPaths) {
    const response = await request.get(pathname, { maxRedirects: 0 });
    expect(response.status(), pathname).toBe(307);
    expect(
      new URL(response.headers()['location'] ?? '', response.url()).pathname,
    ).toBe('/');
  }
});

test('an unclassified route redirects an anonymous visitor to the private entry', async ({
  request,
}) => {
  const response = await request.get('/future-unclassified-page', {
    maxRedirects: 0,
  });

  expect(response.status()).toBe(307);
  expect(
    new URL(response.headers()['location'] ?? '', response.url()).pathname,
  ).toBe('/');
  expect(response.headers()['set-cookie'] ?? '').toMatch(AUTH_COOKIE_PATTERN);
  expect(response.headers()['cache-control']).toBe(
    PRIVATE_DYNAMIC_CACHE_CONTROL,
  );
  expect(response.headers()['cache-control'] ?? '').not.toContain('public');
});

for (const pathname of [
  '/support',
  '/legal-notice',
  '/cookies-policy',
  '/outils',
]) {
  test(`${pathname} is private for anonymous visitors`, async ({ request }) => {
    const response = await request.get(pathname, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(
      new URL(response.headers()['location'] ?? '', response.url()).pathname,
    ).toBe('/');
  });
}

for (const pathname of [
  APP_ROUTES.demo,
  APP_ROUTES.demoAccounts,
  getDemoAccountRoute('demo-pea'),
]) {
  test(`${pathname} remains public for anonymous visitors`, async ({
    request,
  }) => {
    const response = await request.get(pathname, { maxRedirects: 0 });

    expect(response.status()).toBe(200);
    expect(response.headers()['set-cookie'] ?? '').not.toMatch(
      AUTH_COOKIE_PATTERN,
    );
    expect(response.headers()['x-robots-tag']).toBe('noindex, nofollow');
  });
}

for (const pathname of ['/terms', '/privacy-policy']) {
  test(`${pathname} remains readable before sign-in`, async ({ request }) => {
    const response = await request.get(pathname);
    expect(response.status()).toBe(200);
  });
}

test('retired subscription terms are unavailable before sign-in', async ({
  request,
}) => {
  const response = await request.get('/subscription-terms', {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(404);
});

test('the public header session endpoint is anonymous and never cacheable', async ({
  request,
}) => {
  const response = await request.get('/api/public-header-session');

  expect(response.status()).toBe(200);
  await expect(response.json()).resolves.toEqual({ authenticated: false });
  expect(response.headers()['cache-control']).toBe('private, no-store');
  expect(response.headers()['vary']).toContain('Cookie');
});

test('classified health handlers keep their own policy without Auth.js cookies', async ({
  request,
}) => {
  const response = await request.get('/api/health/live');

  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toBe('no-store');
  expect(response.headers()['set-cookie'] ?? '').not.toMatch(
    AUTH_COOKIE_PATTERN,
  );
});

test('protected navigation still redirects anonymous requests before rendering', async ({
  request,
}) => {
  const response = await request.get('/dashboard', { maxRedirects: 0 });
  const location = response.headers()['location'];

  expect(response.status()).toBe(307);
  expect(location).toBeDefined();
  if (!location) {
    throw new Error('Protected redirect did not include a Location header.');
  }
  expect(new URL(location, response.url()).pathname).toBe(APP_ROUTES.home);
  expect(response.headers()['cache-control'] ?? '').not.toContain('public');
});
