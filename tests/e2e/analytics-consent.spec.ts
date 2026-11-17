import { expect, test } from '@playwright/test';

import { signInWithSeededSession } from './auth-helpers';
import { resetTestAuthState } from '../support/test-auth-db';

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async () => {
  await resetTestAuthState();
});

test('private entry has no analytics consent banner or preferences control', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('region', { name: 'Choix de confidentialité' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: /préférences de confidentialité/i }),
  ).toHaveCount(0);
});

test('historical consent cannot restart PostHog or product analytics', async ({
  context,
  page,
}) => {
  await context.addCookies([
    {
      name: 'patriviz_analytics_consent',
      value: encodeURIComponent(
        JSON.stringify({ status: 'granted', version: 'analytics-consent-v6' }),
      ),
      domain: '127.0.0.1',
      path: '/',
    },
  ]);
  const analyticsRequests: string[] = [];
  page.on('request', (request) => {
    if (
      /posthog\.com|googletagmanager\.com|\/api\/analytics\/journey/u.test(
        request.url(),
      )
    )
      analyticsRequests.push(request.url());
  });

  await page.goto('/');
  await signInWithSeededSession(context, {
    email: 'analytics-retired@example.com',
  });
  await page.goto('/dashboard');
  await expect(page.getByRole('main')).toBeVisible();
  expect(analyticsRequests).toEqual([]);
});
