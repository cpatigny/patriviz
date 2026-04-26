import { expect, test } from '@playwright/test';

import { LOGIN_COPY } from '../../lib/constants/login';
import { APP_ROUTES } from '../../lib/constants/routes';

test('unauthenticated users are redirected to the login page', async ({
  page,
}) => {
  await page.goto(APP_ROUTES.home);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.login);
  const visibleLoginPanel = page
    .locator('section:visible')
    .filter({
      has: page.getByRole('heading', { level: 1, name: LOGIN_COPY.heading }),
    })
    .first();

  await expect(
    visibleLoginPanel.getByRole('heading', {
      level: 1,
      name: LOGIN_COPY.heading,
    }),
  ).toBeVisible();
  await expect(
    visibleLoginPanel.getByRole('button', {
      name: LOGIN_COPY.signInButton,
    }),
  ).toBeVisible();
  await expect(visibleLoginPanel.getByText(LOGIN_COPY.helper)).toBeVisible();
});
