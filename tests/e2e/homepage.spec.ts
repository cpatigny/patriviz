import { expect, test } from '@playwright/test';

import { AUTH_ERROR_CODES } from '../../lib/constants/auth-errors';
import { APP_ROUTES } from '../../lib/constants/routes';

const PUBLIC_HERO_HEADING = 'Votre patrimoine, enfin lisible.';
const PUBLIC_REASSURANCE_COPY =
  'Connexion Google, aucune carte bancaire, aucun identifiant bancaire ou courtier à fournir.';

test('unauthenticated users can land directly on the public entry page', async ({
  page,
}) => {
  await page.goto(APP_ROUTES.home);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.home);
  const visibleHeroSection = page
    .locator('section:visible')
    .filter({
      has: page.getByRole('heading', {
        level: 1,
        name: PUBLIC_HERO_HEADING,
      }),
    })
    .first();

  await expect(
    visibleHeroSection.getByRole('heading', {
      level: 1,
      name: PUBLIC_HERO_HEADING,
    }),
  ).toBeVisible();
  await expect(
    visibleHeroSection.getByRole('link', {
      name: 'Créer mon tableau de bord',
    }),
  ).toBeVisible();
  await expect(
    visibleHeroSection.getByText(PUBLIC_REASSURANCE_COPY),
  ).toBeVisible();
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
