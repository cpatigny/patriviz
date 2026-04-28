import { expect, test } from '@playwright/test';

import { AUTH_ERROR_CODES } from '../../lib/constants/auth-errors';
import { LOGIN_COPY } from '../../lib/constants/login';
import { APP_ROUTES } from '../../lib/constants/routes';

test('unauthenticated users can land directly on the public entry page', async ({
  page,
}) => {
  await page.goto(APP_ROUTES.home);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.home);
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

test('unauthenticated users can access the custom auth error page', async ({
  page,
}) => {
  await page.goto(
    `${APP_ROUTES.authError}?error=${AUTH_ERROR_CODES.configuration}`,
  );

  await page.waitForURL((url) => url.pathname === APP_ROUTES.authError);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Connexion indisponible' }),
  ).toBeVisible();
  await expect(
    page.getByText(
      'La connexion Google n’a pas pu être finalisée. Vous pouvez revenir à l’accueil puis relancer la tentative.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Retour à l’accueil' }),
  ).toBeVisible();
  await expect(page.getByText('Code d’erreur')).toHaveCount(0);
});

test('unknown public routes render the shared 404 page', async ({ page }) => {
  await page.goto('/route-introuvable');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Page non trouvée' }),
  ).toBeVisible();
  await expect(page.getByText('404')).toBeVisible();
  await expect(
    page.getByText(
      'Désolé, la page que vous recherchez n’existe pas ou a été déplacée.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Retour à l’accueil' }),
  ).toBeVisible();
});
