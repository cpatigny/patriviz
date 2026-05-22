import {
  expect,
  test,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';

import { USER_ROLES, USER_STATUSES } from '../../lib/constants/auth';
import { APP_ROUTES } from '../../lib/constants/routes';
import type { UserRole } from '../../lib/types/auth';
import {
  getUserRoleByEmail,
  getUserStatusByEmail,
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
  input: {
    email: string;
    name?: string;
    role?: UserRole;
    sensitiveAuthVerifiedAt?: Date | null;
  },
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

async function openAdminRowAction(
  page: Page,
  row: Locator,
  actionName: string,
) {
  await row.getByRole('button', { name: /Gérer/ }).click();
  await page.getByRole('menuitem', { name: actionName }).click();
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
    sensitiveAuthVerifiedAt: new Date(),
  });

  await page.goto(APP_ROUTES.adminAccounts);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Utilisateurs' }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'former@example.com', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Utilisateurs' }),
  ).toBeVisible();
});

test('owners can promote a regular user from the accounts page', async ({
  context,
  page,
}) => {
  await seedUser({
    email: 'viewer@example.com',
    name: 'Viewer',
  });
  await signInWithSeededSession(context, {
    email: bootstrapAdminEmail,
    name: 'Owner',
    role: USER_ROLES.owner,
    sensitiveAuthVerifiedAt: new Date(),
  });

  await page.goto(APP_ROUTES.adminAccounts);

  const userRow = page.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'viewer@example.com',
      exact: true,
    }),
  });

  await openAdminRowAction(page, userRow, 'Rendre admin');
  const dialog = page.getByRole('alertdialog', {
    name: 'Rendre cet utilisateur administrateur ?',
  });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Saisissez CONFIRMER').fill('CONFIRMER');
  await dialog.getByRole('button', { name: 'Confirmer le rôle admin' }).click();

  await expect
    .poll(() => getUserRoleByEmail('viewer@example.com'))
    .toBe(USER_ROLES.admin);
});

test('admins do not see role-management actions', async ({ context, page }) => {
  await seedUser({
    email: 'other-admin@example.com',
    name: 'Other Admin',
    role: USER_ROLES.admin,
  });
  await seedUser({
    email: 'viewer@example.com',
    name: 'Viewer',
  });
  await signInWithSeededSession(context, {
    email: bootstrapAdminEmail,
    name: 'Admin',
    role: USER_ROLES.admin,
    sensitiveAuthVerifiedAt: new Date(),
  });

  await page.goto(APP_ROUTES.adminAccounts);

  const userRow = page.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'viewer@example.com',
      exact: true,
    }),
  });
  const adminRow = page.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'other-admin@example.com',
      exact: true,
    }),
  });

  await expect(
    userRow.getByRole('button', { name: 'Rendre admin' }),
  ).toHaveCount(0);
  await expect(
    adminRow.getByRole('button', { name: 'Rétrograder' }),
  ).toHaveCount(0);
  await expect(adminRow.getByRole('button', { name: 'Bannir' })).toHaveCount(0);

  await adminRow.getByRole('button', { name: /Gérer/ }).click();
  await expect(page.getByRole('menuitem', { name: 'Rétrograder' })).toHaveCount(
    0,
  );
  await expect(page.getByRole('menuitem', { name: 'Bannir' })).toHaveCount(0);
});

test('admins can ban a regular user from the accounts page', async ({
  context,
  page,
}) => {
  await seedUser({
    email: 'viewer@example.com',
    name: 'Viewer',
  });
  await signInWithSeededSession(context, {
    email: bootstrapAdminEmail,
    name: 'Owner',
    role: USER_ROLES.admin,
    sensitiveAuthVerifiedAt: new Date(),
  });

  await page.goto(APP_ROUTES.adminAccounts);

  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'viewer@example.com',
      exact: true,
    }),
  });

  await openAdminRowAction(page, row, 'Bannir');
  const dialog = page.getByRole('alertdialog', {
    name: 'Bannir cet utilisateur ?',
  });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Saisissez CONFIRMER').fill('CONFIRMER');
  await dialog.getByRole('button', { name: 'Bannir le compte' }).click();

  await expect
    .poll(() => getUserStatusByEmail('viewer@example.com'))
    .toBe(USER_STATUSES.banned);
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
    page.getByRole('heading', { level: 1, name: 'Utilisateurs' }),
  ).toBeVisible();

  const mobileAccount = page
    .locator('[data-slot="admin-responsive-list"] [data-slot="accordion-item"]')
    .filter({ hasText: 'brother@example.com' })
    .first();

  await expect(mobileAccount).toContainText('brother@example.com');
  await expect(mobileAccount).toContainText('Utilisateur');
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
