import { expect, test, type BrowserContext } from '@playwright/test';

import { ACCOUNT_ACCESS_LABELS } from '../../lib/constants/admin';
import { USER_ROLES, USER_ROLE_LABELS } from '../../lib/constants/auth';
import { APP_SHELL_COPY } from '../../lib/constants/navigation';
import { APP_ROUTES } from '../../lib/constants/routes';
import type { UserRole } from '../../lib/types/auth';
import {
  resetTestAuthState,
  seedAllowedUser,
  seedAuthenticatedSession,
  seedUser,
  sessionCookieName,
  testBaseUrl,
} from '../support/test-auth-db';

const bootstrapAdminEmail = process.env.ADMIN_EMAIL ?? 'owner@example.com';
const bootstrapAccountAccessLabel = process.env.ADMIN_EMAIL
  ? ACCOUNT_ACCESS_LABELS.bootstrap
  : ACCOUNT_ACCESS_LABELS.removed;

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
  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: APP_SHELL_COPY.openUserMenu }),
  ).toContainText('Owner');
});

test('admins can inspect allowlist entries on mobile without horizontal scrolling', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(APP_ROUTES.adminAllowlist);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptes autorisés' }),
  ).toBeVisible();

  const mobileEntry = page
    .locator('[data-slot="admin-responsive-list"] [data-slot="accordion-item"]')
    .filter({ hasText: 'brother@example.com' })
    .first();

  await expect(mobileEntry).toContainText('brother@example.com');
  await expect(
    mobileEntry.getByRole('button', { name: 'Supprimer' }),
  ).toBeVisible();
  await mobileEntry.getByRole('button', { name: 'Détails de l’accès' }).click();
  await expect(mobileEntry.getByText('Note')).toBeVisible();
  await expect(mobileEntry.getByText('Famille')).toBeVisible();
  await expect(
    mobileEntry.locator('dt').filter({ hasText: 'Ajouté le' }),
  ).toBeVisible();
  await expect(
    mobileEntry.locator('dt').filter({ hasText: 'Mis à jour' }),
  ).toBeVisible();
});

test('admins can access the accounts page and see linked profile status', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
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
        name: bootstrapAdminEmail,
        exact: true,
      }),
    }),
  ).toContainText(bootstrapAccountAccessLabel);
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', {
        name: 'brother@example.com',
        exact: true,
      }),
    }),
  ).toContainText(ACCOUNT_ACCESS_LABELS.allowlisted);
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', {
        name: 'former@example.com',
        exact: true,
      }),
    }),
  ).toContainText(ACCOUNT_ACCESS_LABELS.removed);
});

test('admins can inspect connected accounts on mobile without horizontal scrolling', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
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
  await expect(
    mobileAccount.locator('dt').filter({ hasText: 'Accès' }),
  ).toBeVisible();
  await expect(mobileAccount).toContainText(ACCOUNT_ACCESS_LABELS.allowlisted);
});

test('admins can add a new allowlist entry from the admin page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);
  await page.getByRole('button', { name: 'Ajouter une adresse' }).click();
  await page.getByLabel('Adresse e-mail').fill('brother@example.com');
  await page.getByLabel('Note').fill('Famille');
  await page.getByRole('button', { name: 'Ajouter l’adresse' }).click();

  await expect(
    page.getByText('Adresse ajoutée : brother@example.com.'),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Famille')).toBeVisible();
});

test('admins can remove an allowlist entry from the admin page', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);

  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'brother@example.com',
      exact: true,
    }),
  });

  await row.getByRole('button', { name: 'Supprimer' }).click();
  await expect(
    page.getByRole('heading', {
      name: 'Supprimer cette adresse autorisée ?',
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText(
      'Aucune adresse n’est encore présente dans la liste des accès autorisés.',
    ),
  ).toBeVisible();
});

test('admins can cancel allowlist removal from the confirmation dialog', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);

  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'brother@example.com',
      exact: true,
    }),
  });

  await row.getByRole('button', { name: 'Supprimer' }).click();
  await expect(
    page.getByRole('heading', {
      name: 'Supprimer cette adresse autorisée ?',
    }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Annuler' }).click();

  await expect(
    page.getByRole('heading', {
      name: 'Supprimer cette adresse autorisée ?',
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toBeVisible();
});

test('admins get a field-level error when adding a duplicate allowlist entry', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);
  await page.getByRole('button', { name: 'Ajouter une adresse' }).click();
  await page.getByLabel('Adresse e-mail').fill('Brother@example.com');
  await page.getByLabel('Note').fill('Famille');
  await page.getByRole('button', { name: 'Ajouter l’adresse' }).click();

  await expect(
    page.getByText('Cette adresse existe déjà dans les accès autorisés'),
  ).toBeVisible();
  await expect(page.getByLabel('Adresse e-mail')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page.getByLabel('Adresse e-mail')).toHaveValue(
    'Brother@example.com',
  );
  await expect(page.getByLabel('Note')).toHaveValue('Famille');
});

test('admins get a validation error when adding an invalid email', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);
  const addAddressButton = page.getByRole('button', {
    name: 'Ajouter une adresse',
  });
  const addAddressDialog = page.getByRole('dialog', {
    name: 'Ajouter une adresse',
  });
  await addAddressButton.click();
  await expect(addAddressDialog)
    .toBeVisible({ timeout: 1000 })
    .catch(async () => {
      await addAddressButton.press('Enter');
      await expect(addAddressDialog).toBeVisible();
    });
  await addAddressDialog
    .locator('form')
    .evaluate((form) => form.setAttribute('novalidate', 'true'));
  await page.getByLabel('Adresse e-mail').fill('adresse-invalide');
  await page.getByLabel('Note').fill('Test');
  await page.getByRole('button', { name: 'Ajouter l’adresse' }).click();

  await expect(page.getByText('L’adresse e-mail est invalide')).toBeVisible();
  await expect(page.getByLabel('Adresse e-mail')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page.getByLabel('Adresse e-mail')).toHaveValue(
    'adresse-invalide',
  );
  await expect(page.getByLabel('Note')).toHaveValue('Test');
  await expect(
    page.getByRole('cell', { name: 'adresse-invalide', exact: true }),
  ).toHaveCount(0);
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
    'Votre patrimoine',
  );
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
