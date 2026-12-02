import { expect, test } from '@playwright/test';

test('public entry offers Google sign-in and the two legal documents', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Votre patrimoine, enfin lisible.',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Explorer la démo' }),
  ).toHaveAttribute('href', '/demo');
  await expect(
    page.getByRole('button', { name: /continuer avec google/i }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('main')
      .getByRole('link', { name: /conditions d’utilisation/i }),
  ).toHaveAttribute('href', '/terms');
  await expect(
    page
      .getByRole('main')
      .getByRole('link', { name: /politique de confidentialité/i }),
  ).toHaveAttribute('href', '/privacy-policy');
  await expect(page.getByText(/4,99 €|6,99 €|choisir pro/iu)).toHaveCount(0);
});

test('former login URL returns to the only public entry', async ({ page }) => {
  await page.goto('/login');
  await expect(page).toHaveURL(/\/$/u);
});

test('denied Google access is explained without exposing account details', async ({
  page,
}) => {
  await page.goto('/?error=AccessDenied');
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'n’est pas autorisée',
  );
});

for (const theme of ['light', 'dark']) {
  for (const width of [390, 1536]) {
    test(`public landing remains readable in ${theme} at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript(
        (value) => localStorage.setItem('theme', value),
        theme,
      );
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const footer = await page.locator('footer').boundingBox();
      expect(footer).not.toBeNull();
      const documentHeight = await page.evaluate(
        () => document.documentElement.scrollHeight,
      );
      expect(
        Math.abs(footer!.y + footer!.height - documentHeight),
      ).toBeLessThan(2);
    });
  }
}
