import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { chooseTheme } from './public-theme-helper';
import { signInWithSeededSession } from './auth-helpers';

const ROUTES = [
  '/import-csv-portefeuille',
  '/suivi-plus-values',
  '/suivi-pea',
  '/suivi-cto',
  '/suivi-assurance-vie',
  '/suivi-portefeuille-bourse',
  '/suivi-patrimoine-sans-connexion-bancaire',
  '/outils',
  '/methode-calculs',
  '/calculateur-modified-dietz',
  '/calculateur-tri-portefeuille',
  '/calculateur-twr',
] as const;

for (const width of [390, 1280]) {
  for (const route of ROUTES) {
    test(`${route} preserves readable content and working guide anchors at ${width}px`, async ({
      page,
      context,
    }) => {
      await signInWithSeededSession(context, {
        email: `reading-${width}-${randomUUID()}@example.test`,
      });
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `https://patriviz.com${route}`,
      );
      // Session resolution replaces the anonymous menu and its theme trigger.
      await expect(
        page.locator('header a[href="/dashboard"]').first(),
      ).toBeVisible();
      for (const theme of ['Clair', 'Sombre'] as const) {
        await chooseTheme(page, theme);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
      const anchors = page.locator('main a[href^="#"]');
      for (const anchor of await anchors.all()) {
        const href = await anchor.getAttribute('href');
        if (!href || href === '#') continue;
        await expect(page.locator(href)).toHaveCount(1);
      }
      if (await anchors.count()) {
        const first = anchors.first();
        const href = await first.getAttribute('href');
        await first.click();
        expect(new URL(page.url()).hash).toBe(href);
      }
      if (route.startsWith('/calculateur-')) {
        await page.getByRole('button', { name: 'Utiliser un exemple' }).click();
        const rates = page
          .getByRole('region', { name: 'Vos résultats', exact: true })
          .getByText(/\d+,\d+\s*%/);
        await expect(rates.first()).toBeVisible();
        await page.getByRole('button', { name: 'Réinitialiser' }).click();
        await expect(rates).toHaveCount(0);
      }
    });
  }
}
