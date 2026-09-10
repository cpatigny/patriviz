import { expect, test } from '@playwright/test';

import {
  AUTH_ERROR_CODES,
  AUTH_ERROR_CONTENT,
} from '../../lib/constants/auth-errors';
import { APP_ROUTES } from '../../lib/constants/routes';

const PUBLIC_HERO_HEADING = 'Votre patrimoine, enfin lisible.';
const PUBLIC_REASSURANCE_COPY =
  '1 compte gratuit, sans carte bancaire. Saisie manuelle incluse. Imports CSV avec Essentiel ou Pro.';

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
      name: 'Commencer gratuitement',
    }),
  ).toBeVisible();
  await expect(
    visibleHeroSection.getByText(PUBLIC_REASSURANCE_COPY),
  ).toBeVisible();
});

test('public actions reach the demo, login, pricing and guides without starting checkout', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1536, height: 1024 });
  await page.goto(APP_ROUTES.home);
  const hero = page.getByRole('region', { name: PUBLIC_HERO_HEADING });
  await expect(
    hero.getByRole('link', { name: 'Essayer la démo' }),
  ).toHaveAttribute('href', APP_ROUTES.demo);
  await hero.getByRole('link', { name: 'Commencer gratuitement' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(APP_ROUTES.home);
  await page.getByRole('link', { name: 'Tarifs', exact: true }).first().click();
  await expect(page.locator('#tarifs')).toBeInViewport();
  await expect(
    page.getByRole('link', { name: 'Choisir Essentiel' }),
  ).toHaveAttribute(
    'href',
    '/login?next=%2Fcheckout%2Fplan&interval=annual&plan=ESSENTIAL',
  );
  await expect(page.getByRole('link', { name: 'Choisir Pro' })).toHaveAttribute(
    'href',
    '/login?next=%2Fcheckout%2Fplan&interval=annual&plan=PRO',
  );
  await page.getByRole('link', { name: 'Guides', exact: true }).first().click();
  await expect(page.locator('#usages')).toBeInViewport();
  await expect(
    page
      .getByRole('navigation', { name: 'Guides pour votre suivi' })
      .getByRole('link'),
  ).toHaveCount(5);
  await page
    .getByRole('link', { name: 'Fonctionnalités', exact: true })
    .first()
    .click();
  await expect(page.locator('#fonctionnalites')).toBeInViewport();
  await page.getByRole('link', { name: 'Essayer la démo' }).click();
  await expect(page).toHaveURL(/\/demo$/);
});

for (const theme of ['light', 'dark']) {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1536, height: 1024 },
  ]) {
    test(`landing remains readable and complete in ${theme} theme at ${viewport.width}px`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(
        (value) => localStorage.setItem('theme', value),
        theme,
      );
      await page.goto(APP_ROUTES.home);
      await expect(page.locator('html')).toHaveClass(new RegExp(theme));
      await expect(
        page.getByRole('region', { name: 'Choix de confidentialité' }),
      ).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath('top-with-consent.png'),
      });
      await page.getByRole('button', { name: 'Refuser l’analyse' }).click();
      const additionsBar = page
        .locator('#fonctionnalites dl')
        .filter({ hasText: 'Apports nets externes' })
        .locator('span');
      expect(
        await additionsBar.evaluate(
          (element) => getComputedStyle(element).backgroundColor,
        ),
      ).not.toBe('rgba(0, 0, 0, 0)');
      await page.screenshot({
        path: testInfo.outputPath('complete-page.png'),
        fullPage: true,
      });
      for (const selector of [
        '#fonctionnalites',
        '#account-story-title',
        '#usages',
        '#tarifs',
        '#questions-title',
        '#connexion',
        'footer',
      ]) {
        const section = page.locator(selector);
        await expect(section).toBeVisible();
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    });
  }
}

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
      AUTH_ERROR_CONTENT[AUTH_ERROR_CODES.configuration].description,
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Réessayer avec Google' }),
  ).toHaveAttribute('href', APP_ROUTES.login);
  await expect(
    page.getByRole('link', { name: 'Contacter le support' }),
  ).toHaveAttribute('href', APP_ROUTES.support);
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
