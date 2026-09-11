import { expect, test, type Page } from '@playwright/test';

/** Opens scenario actions and waits until the expanding panel stops clipping them. */
async function openScenarioActions(page: Page) {
  await page.getByRole('button', { name: /Enregistrer ou partager/ }).click();
  const panel = page.getByRole('region', {
    name: /^Enregistrer ou partager/,
  });
  await expect(panel).toBeVisible();
  // Scrolling to a button inside an expanding overflow-hidden panel can move
  // its content between pointer-down and pointer-up, losing the click.
  await expect
    .poll(() =>
      panel.evaluate((element) => element.clientHeight >= element.scrollHeight),
    )
    .toBe(true);
}

async function chooseTheme(page: Page, theme: 'Clair' | 'Sombre') {
  const control = page
    .getByRole('button', { name: "Changer l'apparence" })
    .filter({ visible: true })
    .first();
  await expect(control).toBeEnabled();
  await control.focus();
  await expect(control).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: theme, exact: true }).click();
  await expect(page.locator('html')).toHaveClass(
    new RegExp(theme === 'Clair' ? 'light' : 'dark'),
  );
}

test('unknown public URLs return a noindex 404 without a canonical link', async ({
  page,
}) => {
  const response = await page.goto('/page-publique-inconnue');

  expect(response?.status()).toBe(404);
  const robotsDirectives = await page
    .locator('meta[name="robots"]')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('content')),
    );
  expect(robotsDirectives).not.toHaveLength(0);
  expect(robotsDirectives).toContain('noindex, follow');
  expect(
    robotsDirectives.every((content) => content?.includes('noindex')),
  ).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});

for (const width of [390, 1536]) {
  test(`public discovery keeps navigation, consent and results usable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    const consent = page.getByRole('region', {
      name: 'Choix de confidentialité',
    });
    await expect(consent).toBeVisible();
    await page.getByRole('button', { name: 'Refuser l’analyse' }).click();
    await expect(consent).toBeHidden();
    const hero = page.getByRole('region', {
      name: 'Votre patrimoine, enfin lisible.',
    });
    await expect(
      hero.getByRole('link', { name: 'Commencer gratuitement' }),
    ).toHaveAttribute('href', '/login');
    await hero.getByRole('link', { name: 'Essayer la démo' }).click();
    await expect(page).toHaveURL(/\/demo$/);

    for (const route of [
      '/',
      '/suivi-pea',
      '/suivi-patrimoine',
      '/tableau-de-bord-patrimoine',
      '/suivi-patrimoine-manuel',
      '/alternative-excel-suivi-patrimoine',
      '/calculateur-performance-portefeuille',
    ]) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `https://patriviz.com${route === '/' ? '' : route}`,
      );
      await expect(consent).toBeHidden();
      for (const theme of ['Clair', 'Sombre'] as const) {
        await chooseTheme(page, theme);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
      }
      if (width === 390) {
        const menu = page.getByRole('button', {
          name: 'Ouvrir le menu public',
        });
        await menu.focus();
        await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog');
        await expect(
          dialog.getByRole('link', { name: 'Démo', exact: true }),
        ).toHaveAttribute('href', '/demo');
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(menu).toBeFocused();
      }
    }
    await page.goto('/suivi-pea');
    await page
      .getByRole('link', { name: 'Commencer le suivi de mon PEA' })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/alternative-excel-suivi-patrimoine');
    const comparison = page.getByRole('table', {
      name: 'Comparer les usages : Excel et Patriviz',
    });
    const mobileComparison = page.locator(
      'dl[aria-label="Comparatif Excel et Patriviz sur mobile"]',
    );
    if (width === 390) {
      await expect(comparison).toBeHidden();
      await expect(mobileComparison).toBeVisible();
      const criterion = mobileComparison
        .locator(':scope > div')
        .filter({ hasText: 'Personnalisation' });
      await expect(criterion.getByText('Très élevée')).toBeVisible();
      await expect(criterion.getByText('Structure prédéfinie')).toBeVisible();
      await expect(
        mobileComparison.getByText(/Imports CSV avec Essentiel ou Pro/),
      ).toBeVisible();
    } else {
      await expect(comparison).toBeVisible();
      await expect(mobileComparison).toBeHidden();
      const row = comparison.getByRole('row', { name: /Personnalisation/ });
      await expect(row.getByRole('cell').first()).toHaveText('Très élevée');
      await expect(row.getByRole('cell').last()).toHaveText(
        'Structure prédéfinie',
      );
    }
    const preview = page.getByRole('region', {
      name: 'Les mêmes données. Une autre lecture de votre patrimoine.',
    });
    await expect(preview).toBeVisible();
    const balances = preview.getByRole('table', {
      name: 'Soldes au 15 mai 2025',
    });
    const allocation = preview.getByRole('list', {
      name: 'Répartition par compte',
    });
    for (const account of ['PEA', 'Assurance-vie', 'Livret']) {
      const amount = await balances
        .getByRole('row')
        .filter({ hasText: account })
        .getByRole('cell')
        .innerText();
      await expect(
        allocation.getByRole('listitem').filter({ hasText: account }),
      ).toContainText(amount);
    }
    const closing = page.getByRole('region', {
      name: 'Votre premier compte, une première vue d’ensemble.',
    });
    await expect(
      closing.getByRole('link', { name: 'Voir la démo' }),
    ).toHaveAttribute('href', '/demo');
    await page
      .getByRole('link', { name: 'Essayer une alternative à Excel' })
      .first()
      .click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test(`calculator changes real results, resets and persists an explicit scenario at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/calculateur-performance-portefeuille');
    await page.getByRole('button', { name: 'Refuser l’analyse' }).click();
    const result = page.getByRole('region', { name: 'Vos résultats' });
    await expect(result.getByText(/23,50/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Utiliser un exemple' }).click();
    const remove = page.getByRole('button', { name: 'Supprimer la ligne' });
    while (await remove.count()) await remove.first().click();
    await expect(result.getByText(/23,50/).first()).toBeVisible();
    await page
      .getByRole('textbox', { name: 'Valeur finale', exact: true })
      .fill('11000');
    await expect(result.getByText(/10,00/).first()).toBeVisible();
    await openScenarioActions(page);
    await page.getByRole('button', { name: /Enregistrer une copie/ }).click();
    await page.getByLabel('Nom du scénario').fill('Mon test public');
    await page
      .getByRole('button', { name: 'Enregistrer', exact: true })
      .click();
    await expect(
      page.getByText('Enregistré sur cet appareil.', { exact: true }),
    ).toBeVisible();
    await page.reload();
    await openScenarioActions(page);
    await page.getByRole('button', { name: /Ouvrir mes scénarios/ }).click();
    const drawer = page.getByRole('dialog', {
      name: 'Mes scénarios',
      exact: true,
    });
    await expect(drawer).toBeVisible();
    await expect(
      drawer.getByRole('heading', { name: 'Mon test public' }),
    ).toBeVisible();
    await drawer.getByRole('button', { name: 'Charger ce scénario' }).click();
    await expect(result.getByText(/10,00/).first()).toBeVisible();
    await page.getByRole('button', { name: 'Réinitialiser' }).click();
    await expect(result.getByText(/10,00/)).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}

for (const width of [640, 1280]) {
  test(`public header exposes signup without overflow at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/demo');
    await page.getByRole('button', { name: 'Refuser l’analyse' }).click();
    const signup = page
      .locator('header')
      .getByRole('link', { name: 'Commencer gratuitement' });
    for (const theme of ['Clair', 'Sombre'] as const) {
      await chooseTheme(page, theme);
      await expect(signup).toBeVisible();
      await expect(signup).toHaveAttribute('href', '/login');
      await signup.focus();
      await expect(signup).toBeFocused();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      const signupBounds = await signup.boundingBox();
      const logoBounds = await page
        .locator('header')
        .getByRole('link', { name: /Patriviz/u })
        .boundingBox();
      expect(signupBounds).not.toBeNull();
      expect(logoBounds).not.toBeNull();
      expect(logoBounds!.x + logoBounds!.width).toBeLessThan(signupBounds!.x);
    }
    await signup.click();
    await expect(page).toHaveURL(/\/login$/);
  });
}
