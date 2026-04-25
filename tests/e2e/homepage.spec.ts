import { expect, test } from '@playwright/test';

import { APP_ROUTES } from '../../lib/constants/routes';

test('unauthenticated users are redirected to the login page', async ({
  page,
}) => {
  await page.goto(APP_ROUTES.home);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.login);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Se connecter à Patriviz',
  );
  await expect(
    page.getByRole('button', {
      name: 'Se connecter avec Google',
    }),
  ).toBeVisible();
  await expect(
    page.getByText('Seuls les comptes autorisés peuvent se connecter.'),
  ).toBeVisible();
});
