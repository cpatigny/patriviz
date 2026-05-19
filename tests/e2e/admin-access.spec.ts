import { expect, test, type BrowserContext } from '@playwright/test';

import { USER_ROLES, USER_ROLE_LABELS } from '../../lib/constants/auth';
import { APP_ROUTES } from '../../lib/constants/routes';
import type { UserRole } from '../../lib/types/auth';
import {
  resetTestAuthState,
  seedAuthenticatedSession,
  seedUser,
  sessionCookieName,
  testBaseUrl,
} from '../support/test-auth-db';

const bootstrapAdminEmail = process.env.ADMIN_EMAIL ?? 'owner@example.com';

test.beforeEach(async () => {
  await resetTestAuthState();
});

async function signInWithSeededSession(
  context: BrowserContext,
  input: { email: string; name?: string; role?: UserRole },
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

test('admins can access the admin hub', async ({ context, page }) => {
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.admin);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Centre d’administration' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Ouvrir' }).first(),
  ).toBeVisible();
});

test('admins can access the accounts page and see linked profile status', async ({
  context,
  page,
}) => {
  await seedUser({
    email: 'brother@example.com',
    name: 'Brother',
  });
  await seedUser({
    email: 'former@example.com',
    name: 'Former',
  });
  await signInWithSeededSession(context, {
    email: bootstrapAdminEmail,
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAccounts);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptes connectés' }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'former@example.com', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', {
        name: 'brother@example.com',
        exact: true,
      }),
    }),
  ).toContainText(USER_ROLE_LABELS[USER_ROLES.user]);
});

test('admins can inspect connected accounts on mobile without horizontal scrolling', async ({
  context,
  page,
}) => {
  await seedUser({
    email: 'brother@example.com',
    name: 'Brother',
  });
  await signInWithSeededSession(context, {
    email: bootstrapAdminEmail,
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(APP_ROUTES.adminAccounts);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptes connectés' }),
  ).toBeVisible();

  const mobileAccount = page
    .locator('[data-slot="admin-responsive-list"] [data-slot="accordion-item"]')
    .filter({ hasText: 'brother@example.com' })
    .first();

  await expect(mobileAccount).toContainText('brother@example.com');
  await expect(mobileAccount).toContainText(USER_ROLE_LABELS[USER_ROLES.user]);
  await mobileAccount
    .getByRole('button', { name: 'Détails du compte' })
    .click();
  await expect(
    mobileAccount.locator('dt').filter({ hasText: 'Profil' }),
  ).toBeVisible();
  await expect(
    mobileAccount
      .locator('dt')
      .filter({ hasText: 'Profil' })
      .locator('xpath=following-sibling::dd[1]'),
  ).toContainText('Brother');
});

test('non-admin users are redirected away from the accounts page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.adminAccounts);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.dashboard);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Votre patrimoine',
  );
});

test('non-admin users are redirected away from the admin hub', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.admin);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.dashboard);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Votre patrimoine',
  );
});
