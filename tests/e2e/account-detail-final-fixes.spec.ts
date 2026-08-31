import { expect, test, type Page } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  getAccountRoute,
  resetPortfolioAccountsE2EState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioTaxLot,
  seedPortfolioValuationSnapshot,
  signInWithSeededSession,
} from './portfolio-accounts-helpers';
import type { PortfolioAccountKind } from '../../lib/types/portfolio';

test.beforeEach(async () => {
  await resetPortfolioAccountsE2EState();
});

async function seedEstablishedAccount(
  profileId: string,
  kind: PortfolioAccountKind,
) {
  const account = await seedPortfolioAccount({
    profileId,
    kind,
    name: `Compte ${kind}`,
    institution: 'Établissement test',
    openedAt: new Date('2021-01-01'),
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Support test',
    assetType:
      kind === PORTFOLIO_ACCOUNT_KINDS.pea ||
      kind === PORTFOLIO_ACCOUNT_KINDS.brokerage
        ? PORTFOLIO_POSITION_ASSET_TYPES.etf
        : PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    portfolioPositionId: position.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    amount: '1000.00',
    quantity: '10.00000000',
    unitPrice: '100.00000000',
    executedAt: new Date('2021-01-03'),
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2026-08-01'),
    value: '1200.00',
  });
  return { ...account, positionId: position.id };
}

async function settleAnalysis(page: Page) {
  // The phone analysis bundle is deferred until its boundary approaches the viewport.
  await page
    .getByRole('navigation', { name: 'Sections du compte' })
    .scrollIntoViewIfNeeded();
  const analysis = page.getByRole('region', { name: 'Analyse du compte' });
  await analysis.scrollIntoViewIfNeeded();
  await expect(analysis.locator('.recharts-surface').first()).toBeVisible();
  await expect(analysis.locator('[data-slot="skeleton"]')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  return analysis;
}

test('summary correction opens fiscal assumptions from operations and preserves query state', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'summary-fiscal-link@example.com',
  });
  const account = await seedEstablishedAccount(
    user.profileId,
    PORTFOLIO_ACCOUNT_KINDS.per,
  );
  await page.goto(
    `${getAccountRoute(account.id)}?tab=transactions&opPage=2&valPage=3`,
  );
  await expect(page.getByRole('tab', { name: 'Opérations' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.locator('#tax-assumptions')).toHaveCount(0);
  await page
    .getByRole('region', { name: 'Résumé financier du compte' })
    .getByRole('link', { name: 'Modifier' })
    .click();
  await expect(page).toHaveURL(
    /tab=fiscal&opPage=2&valPage=3#tax-assumptions$/,
  );
  await expect(page.locator('#tax-assumptions')).toBeVisible();
  await expect(page.getByLabel('Mode de sortie')).toBeVisible();
});

test('summary drawer correction opens fiscal history from supports', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'drawer-fiscal-link@example.com',
  });
  const account = await seedEstablishedAccount(
    user.profileId,
    PORTFOLIO_ACCOUNT_KINDS.brokerage,
  );
  await seedPortfolioTaxLot({
    accountId: account.id,
    kind: 'TRANSFER_IN',
    productType: 'SECURITY',
    amount: '1500.00',
    taxRegime: 'CAPITAL_GAINS',
    positionId: account.positionId,
    quantity: '10.00000000',
    acquiredAt: new Date('2021-01-03'),
    costBasisAmount: null,
  });
  await page.goto(`${getAccountRoute(account.id)}?opPage=2`);
  await page
    .getByRole('button', { name: 'Voir le détail fiscal' })
    .first()
    .click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await drawer.locator('a[href$="#tax-history"]').first().click();
  await expect(page).toHaveURL(/opPage=2&tab=fiscal#tax-history$/);
  await expect(page.locator('#tax-history')).toBeVisible();
});

for (const hash of ['tax-assumptions', 'tax-history']) {
  test(`legacy #${hash} selects eligible fiscal content without changing no-hash default`, async ({
    context,
    page,
  }) => {
    const { user } = await signInWithSeededSession(context, {
      email: `${hash}@example.com`,
    });
    const account = await seedEstablishedAccount(
      user.profileId,
      PORTFOLIO_ACCOUNT_KINDS.per,
    );
    await page.goto(`${getAccountRoute(account.id)}?opPage=2#${hash}`);
    await expect(page).toHaveURL(new RegExp(`opPage=2&tab=fiscal#${hash}$`));
    await expect(page.locator(`#${hash}`)).toBeVisible();
    await page.goto(getAccountRoute(account.id));
    await expect(
      page.getByRole('tab', { name: 'Supports', exact: true }),
    ).toHaveAttribute('aria-selected', 'true');
    const balance = await seedPortfolioAccount({
      profileId: user.profileId,
      kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
      name: 'Livret',
    });
    await page.goto(`${getAccountRoute(balance.id)}#${hash}`);
    await expect(
      page.getByRole('tab', { name: 'Soldes', exact: true }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(new URL(page.url()).searchParams.has('tab')).toBe(false);
    await expect(page.getByRole('tab', { name: 'Fiscalité' })).toHaveCount(0);
  });
}

for (const [kind, count] of [
  [PORTFOLIO_ACCOUNT_KINDS.livretA, 1],
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance, 2],
  [PORTFOLIO_ACCOUNT_KINDS.pea, 3],
] as const) {
  test(`renders balanced ${count}-metric geometry at tablet and desktop`, async ({
    context,
    page,
  }) => {
    const { user } = await signInWithSeededSession(context, {
      email: `geometry-${count}@example.com`,
    });
    const account =
      count === 1
        ? await seedPortfolioAccount({
            profileId: user.profileId,
            kind,
            name: 'Livret géométrie',
          })
        : await seedEstablishedAccount(user.profileId, kind);
    for (const width of [900, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(getAccountRoute(account.id));
      const strip = page.getByTestId('account-summary-strip');
      await expect(strip).toBeVisible();
      await expect(strip.getByTestId('account-summary-metric')).toHaveCount(
        count,
      );
      const geometry = await strip.evaluate((element) => ({
        width: element.getBoundingClientRect().width,
        metrics: Array.from(element.children).map((child) => {
          const rect = child.getBoundingClientRect();
          const style = getComputedStyle(child);
          return {
            width: rect.width,
            y: rect.y,
            borderTop: style.borderTopWidth,
            borderLeft: style.borderLeftWidth,
            paddingLeft: style.paddingLeft,
            fontSize: getComputedStyle(child.children[1]!).fontSize,
          };
        }),
      }));
      console.log(
        `METRIC_GEOMETRY ${kind} ${width} ${JSON.stringify(geometry)}`,
      );
      expect(geometry.width).toBeGreaterThan(500);
      for (const [index, metric] of geometry.metrics.entries()) {
        const layout = expectedMetricLayout(width, count, index);
        expect(
          Math.abs(metric.width - geometry.width / layout.columns),
        ).toBeLessThan(2);
        expect(metric.borderTop).toBe(layout.borderTop);
        expect(metric.borderLeft).toBe(layout.borderLeft);
        if (width >= 1280) expect(metric.y).toBe(geometry.metrics[0]!.y);
        if (layout.fullTabletRow) expect(metric.paddingLeft).toBe('0px');
      }
      if (count > 1)
        expect
          .soft(parseFloat(geometry.metrics[0]!.fontSize))
          .toBeGreaterThan(parseFloat(geometry.metrics[1]!.fontSize));
    }
  });
}

function expectedMetricLayout(width: number, count: number, index: number) {
  const fullTabletRow = width < 1280 && count === 3 && index === 2;
  return {
    fullTabletRow,
    columns: fullTabletRow ? 1 : width >= 1280 ? count : Math.min(count, 2),
    borderTop: fullTabletRow ? '1px' : '0px',
    borderLeft: index > 0 && !fullTabletRow ? '1px' : '0px',
  };
}

test('keeps loaded essential analysis compact with all secondary analyses reachable', async ({
  context,
  page,
}) => {
  test.setTimeout(90_000);
  const { user } = await signInWithSeededSession(context, {
    email: 'compact-analysis@example.com',
  });
  const account = await seedEstablishedAccount(
    user.profileId,
    PORTFOLIO_ACCOUNT_KINDS.pea,
  );
  for (const width of [1440, 390]) {
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({
        width,
        height: width === 1440 ? 1000 : 844,
      });
      await page.addInitScript(
        (value) => localStorage.setItem('theme', value),
        theme,
      );
      await page.goto(getAccountRoute(account.id));
      const refuse = page.getByRole('button', {
        name: /Tout refuser|Refuser/i,
      });
      if (await refuse.isVisible()) await refuse.click();
      const analysis = await settleAnalysis(page);
      await expect(
        analysis.getByText('Évolution du compte', { exact: true }),
      ).toBeVisible();
      const details = analysis.getByRole('button', {
        name: 'Analyses détaillées',
      });
      await expect(details).toHaveAttribute('aria-expanded', 'false');
      await expect(
        analysis.getByText('Performance annuelle', { exact: true }),
      ).not.toBeVisible();
      const navDepth = await page
        .getByRole('navigation', { name: 'Sections du compte' })
        .evaluate(
          (element) => element.getBoundingClientRect().top + window.scrollY,
        );
      const chartHeight = await analysis
        .locator('.recharts-surface')
        .first()
        .evaluate((element) => element.getBoundingClientRect().height);
      console.log(
        `LOADED_LAYOUT ${width} ${theme} navDepth=${navDepth} chartHeight=${chartHeight}`,
      );
      console.log(
        'LAYOUT_REGIONS',
        await page
          .locator(
            'main header, [data-account-detail-overview], [data-testid="account-summary-strip"], #account-analysis-heading, [aria-labelledby="account-analysis-heading"] > div, [aria-labelledby="account-analysis-heading"] [data-slot="card"]',
          )
          .evaluateAll((elements) =>
            elements.map((element) => ({
              tag: element.tagName,
              label: element.textContent?.slice(0, 55),
              y: element.getBoundingClientRect().top + window.scrollY,
              height: element.getBoundingClientRect().height,
            })),
          ),
      );
      // Agreed tolerance: approximately one desktop viewport, two phone viewports.
      expect(navDepth).toBeLessThanOrEqual(width === 1440 ? 1024 : 2 * 844);
      expect(chartHeight).toBeGreaterThanOrEqual(250);
      await page.evaluate(() => window.scrollTo(0, 0));
      if (process.env.FINAL_FIX_CAPTURES === '1')
        await page.screenshot({
          path: `.superpowers/sdd/2026-08-30-account-detail-visual-redesign/final-fixes-${width}-${theme}.png`,
          fullPage: true,
        });
      await details.click();
      await expect(details).toHaveAttribute('aria-expanded', 'true');
      await expect(
        analysis.getByText('Valorisation par support', { exact: true }),
      ).toBeVisible();
      await expect(
        analysis.getByText('Évolution des plus-values', { exact: true }),
      ).toBeVisible();
      await expect(
        analysis.getByText('Performance annuelle', { exact: true }),
      ).toBeVisible();
    }
  }
});

test('arrow then Space activates the focused tab through native navigation', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'space-tab@example.com',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    name: 'PEA clavier',
  });
  await page.goto(getAccountRoute(account.id));
  // Opening the app's help drawer proves hydration before keyboard-only navigation.
  await page
    .getByRole('button', { name: 'Ouvrir les questions fréquentes' })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Fermer/ })
    .click();
  const supports = page.getByRole('tab', { name: 'Supports', exact: true });
  const operations = page.getByRole('tab', { name: 'Opérations' });
  await supports.focus();
  await page.keyboard.press('ArrowRight');
  await expect(operations).toBeFocused();
  await expect(operations).toHaveAttribute('aria-selected', 'false');
  await page.keyboard.press('Space');
  await expect(page).toHaveURL(/tab=transactions$/);
  await expect(operations).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByRole('tabpanel', { name: 'Opérations' }),
  ).not.toHaveAttribute('aria-busy', 'true');
});
