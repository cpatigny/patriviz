import { expect, test } from '@playwright/test';

import {
  resetTestAuthState,
  seedAuthenticatedSession,
  testBaseUrl,
  sessionCookieName,
} from '../support/test-auth-db';

test.beforeEach(async () => {
  await resetTestAuthState();
});

test('login page shows the access denied state', async ({ page }) => {
  await page.goto('/login?error=AccessDenied');

  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Sign in to Patriviz',
  );
  await expect(
    page.getByText('This Google account is not authorized for this site.'),
  ).toBeVisible();
});

test('authenticated users visiting /login are redirected to /dashboard', async ({
  context,
  page,
}) => {
  const { sessionToken, user } = await seedAuthenticatedSession({
    email: 'brother@example.com',
    name: 'Brother',
  });

  await context.addCookies([
    {
      name: sessionCookieName,
      value: sessionToken,
      url: testBaseUrl,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);

  await page.goto('/login');

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Authenticated session is working',
  );
  await expect(page.getByText(user.email!)).toBeVisible();
});
