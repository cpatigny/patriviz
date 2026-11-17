import { expect, test } from '@playwright/test';

const formerDiscoveryPages = [
  '/suivi-pea',
  '/suivi-patrimoine',
  '/tableau-de-bord-patrimoine',
  '/alternative-excel-suivi-patrimoine',
  '/calculateur-performance-portefeuille',
  '/outils',
];

for (const route of formerDiscoveryPages) {
  test(`former discovery page ${route} requires authentication`, async ({
    page,
  }) => {
    await page.goto(route);
    await expect(page).toHaveURL(/\/$/u);
    await expect(
      page.getByRole('heading', { name: /accès privé/i }),
    ).toBeVisible();
  });
}

test('private entry is excluded from search indexing and offers no acquisition path', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    /noindex/u,
  );
  await expect(
    page.getByRole('link', {
      name: /essayer la démo|choisir essentiel|choisir pro/i,
    }),
  ).toHaveCount(0);
});
