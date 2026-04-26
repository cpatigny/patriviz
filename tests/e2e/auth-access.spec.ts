import type { BrowserContext, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { USER_ROLES, USER_ROLE_LABELS } from '../../lib/constants/auth';
import { LOGIN_COPY } from '../../lib/constants/login';
import { ACCESS_DENIED_REDIRECT, APP_ROUTES } from '../../lib/constants/routes';
import {
  resetTestAuthState,
  seedAllowedUser,
  seedAuthenticatedSession,
  sessionCookieName,
  testBaseUrl,
} from '../support/test-auth-db';

function visibleLoginPanel(page: Page) {
  return page
    .locator('section:visible')
    .filter({
      has: page.getByRole('heading', { level: 1, name: LOGIN_COPY.heading }),
    })
    .first();
}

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

test('public entry page shows the access denied state', async ({ page }) => {
  await page.goto(ACCESS_DENIED_REDIRECT);

  await expect(
    visibleLoginPanel(page).getByRole('heading', {
      level: 1,
      name: LOGIN_COPY.heading,
    }),
  ).toBeVisible();
  await expect(
    visibleLoginPanel(page).getByText(LOGIN_COPY.accessDenied),
  ).toBeVisible();
});

test('authenticated users visiting / are redirected to /dashboard', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.home);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.dashboard);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'La session authentifiée fonctionne',
  );
  await expect(page.getByText(user.email!)).toBeVisible();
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
    'La session authentifiée fonctionne',
  );
  await expect(page.getByText(user.email!)).toBeVisible();
  await expect(
    page.getByText(USER_ROLE_LABELS[USER_ROLES.admin], { exact: true }),
  ).toBeVisible();
});

test('admins can access the allowlist page and see current entries', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await seedAllowedUser('owner@example.com', 'Administrateur principal');
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptes autorisés' }),
  ).toBeVisible();
  await expect(page.getByText('brother@example.com')).toBeVisible();
  await expect(page.getByText('owner@example.com')).toBeVisible();
});

test('non-admin users are redirected away from the allowlist page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.adminAllowlist);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.dashboard);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'La session authentifiée fonctionne',
  );
});

test('signing out clears the session and sends the user back to the public entry page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.dashboard);
  await page.getByRole('button', { name: 'Se déconnecter' }).click();

  await page.waitForURL((url) => url.pathname === APP_ROUTES.home);
  await expect(
    visibleLoginPanel(page).getByRole('heading', {
      level: 1,
      name: LOGIN_COPY.heading,
    }),
  ).toBeVisible();

  await page.goto(APP_ROUTES.dashboard);
  await page.waitForURL((url) => url.pathname === APP_ROUTES.home);
});
