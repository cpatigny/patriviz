import type { BrowserContext } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { USER_ROLES } from '../../lib/constants/auth';
import { ACCESS_DENIED_REDIRECT, APP_ROUTES } from '../../lib/constants/routes';
import {
  resetTestAuthState,
  sessionCookieName,
  seedAuthenticatedSession,
  testBaseUrl,
} from '../support/test-auth-db';

test.beforeEach(async () => {
  await resetTestAuthState();
});

async function signInWithSeededSession(
  context: BrowserContext,
  input: { email: string; name?: string; role?: string },
) {
  const seededSession = await seedAuthenticatedSession(input);

  await context.addCookies([
    {
      name: sessionCookieName,
      value: seededSession.sessionToken,
      url: testBaseUrl,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);

  return seededSession;
}

test('login page shows the access denied state', async ({ page }) => {
  await page.goto(ACCESS_DENIED_REDIRECT);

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
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.login);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.dashboard);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Authenticated session is working',
  );
  await expect(page.getByText(user.email!)).toBeVisible();
  await expect(page.getByText(USER_ROLES.user, { exact: true })).toBeVisible();
});

test('bootstrap admin sessions surface the persisted ADMIN role on the dashboard', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.dashboard);

  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Authenticated session is working',
  );
  await expect(page.getByText(user.email!)).toBeVisible();
  await expect(page.getByText(USER_ROLES.admin, { exact: true })).toBeVisible();
});

test('signing out clears the session and sends the user back to the login page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.dashboard);
  await page.getByRole('button', { name: 'Sign out' }).click();

  await page.waitForURL((url) => url.pathname === APP_ROUTES.login);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Sign in to Patriviz',
  );

  await page.goto(APP_ROUTES.dashboard);
  await page.waitForURL((url) => url.pathname === APP_ROUTES.login);
});
