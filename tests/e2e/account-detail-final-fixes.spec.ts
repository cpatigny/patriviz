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
import {
  seedActiveBillingSubscription,
  seedCheckoutLegalAcceptance,
} from '../support/test-auth-db';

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
  // Primary analysis must load without scrolling; hidden details may remain pending.
  const analysis = page.getByRole('region', { name: 'Analyse du compte' });
  await expect(analysis.locator('.recharts-surface').first()).toBeVisible();
  await expect(analysis.locator('[data-slot="skeleton"]:visible')).toHaveCount(
    0,
  );
  await analysis.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  return analysis;
}

test('mobile account header groups import management and help on one row', async ({
  context,
  page,
}, testInfo) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'mobile-header@example.com',
  });
  const account = await seedEstablishedAccount(
    user.profileId,
    PORTFOLIO_ACCOUNT_KINDS.pea,
  );
  await seedActiveBillingSubscription({
    plan: 'ESSENTIAL',
    profileId: user.profileId,
  });
  await seedCheckoutLegalAcceptance({
    profileId: user.profileId,
    userId: user.id,
  });
  for (const width of [320, 390, 529]) {
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript(
        (value) => localStorage.setItem('theme', value),
        theme,
      );
      await page.goto(getAccountRoute(account.id));
      const refuse = page.getByRole('button', {
        name: /Tout refuser|Refuser/i,
      });
      if (await refuse.isVisible()) await refuse.click();
      const header = page.getByTestId('account-detail-header-actions');
      const importer = header.getByRole('button', {
        name: 'Importer',
        exact: true,
      });
      const manage = header.getByRole('button', { name: /Gérer/ });
      const help = header.getByRole('button', { name: /Aide/ });
      await expect(importer).toBeVisible();
      await expect(manage).toContainText('Gérer');
      await expect(help).toContainText('Aide');
      await expect(
        page.locator('[data-hydrated-account-detail-tab]'),
      ).toBeAttached();
      await page.evaluate(() => document.fonts.ready);
      // Read all three centers in one layout frame, even if the header moves.
      const boxes = await importer
        .or(manage)
        .or(help)
        .evaluateAll((buttons) =>
          buttons.map((button) => {
            const { y, height } = button.getBoundingClientRect();
            return { center: y + height / 2, height };
          }),
        );
      expect(boxes).toHaveLength(3);
      for (const box of boxes) {
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(Math.abs(box.center - boxes[0]!.center)).toBeLessThan(2);
      }
      await manage.click();
      await expect(page.getByRole('menu')).toBeVisible();
      await page.keyboard.press('Escape');
      await help.click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(
        page.getByRole('heading', {
          name: 'Questions fréquentes',
          exact: true,
        }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(help).toBeFocused();
      await header.screenshot({
        path: testInfo.outputPath(`header-${width}-${theme}.png`),
      });
      await importer.click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
    }
  }
});

test('support help and onboarding glossary remain reachable in compact layouts', async ({
  context,
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  const { user } = await signInWithSeededSession(context, {
    email: 'compact-supports@example.com',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    name: 'PEA démarrage',
    institution: 'Banque E2E',
  });
  await seedPortfolioPosition({
    accountId: account.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    label: 'ETF Monde',
  });
  for (const width of [1440, 390]) {
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 });
      // Mount the page without transitions, then enable them before opening.
      // This also covers Base UI caching disabled motion during theme setup.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(
        (value) => localStorage.setItem('theme', value),
        theme,
      );
      await page.goto(getAccountRoute(account.id));
      const refuse = page.getByRole('button', {
        name: /Tout refuser|Refuser/i,
      });
      if (await refuse.isVisible()) await refuse.click();
      const onboarding = page
        .getByRole('region', { name: 'Vue d’ensemble du compte', exact: true })
        .getByTestId('account-onboarding');
      await expect(
        onboarding.getByRole('button', {
          name: 'Ajouter ma première position',
        }),
      ).toBeVisible();
      const glossary = onboarding
        .locator('[data-slot="accordion-item"]')
        .filter({
          has: page.getByRole('button', { name: 'Comprendre les termes' }),
        });
      await expect(glossary.locator('dd').first()).not.toBeVisible();
      await onboarding.screenshot({
        path: testInfo.outputPath(`onboarding-${width}-${theme}.png`),
      });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const glossaryTrigger = glossary.getByRole('button', {
        name: 'Comprendre les termes',
      });
      await glossaryTrigger.focus();
      await page.keyboard.press('Enter');
      await expect(glossary.locator('dd').first()).toBeVisible();
      const panel = glossary.locator('[data-slot="accordion-content"]');
      await expect(panel).toHaveCSS('transition-property', 'height');
      await expect(panel).toHaveCSS('transition-duration', '0.2s');
      await expect
        .poll(() => panel.evaluate((element) => element.getAnimations().length))
        .toBe(0);
      // Observe the browser's transition lifecycle, not sampled frames: a busy
      // CI worker can miss every intermediate frame of a valid 200 ms transition.
      const closingTransitionElapsed = await panel.evaluate(
        (element) =>
          new Promise<number>((resolve, reject) => {
            const timer = setTimeout(() => {
              cleanup();
              reject(
                new Error(
                  `No completed height closing transition; style=${element.getAttribute('style')}; hidden=${element.hasAttribute('hidden')}`,
                ),
              );
            }, 2000);
            function cleanup() {
              clearTimeout(timer);
              element.removeEventListener('transitionend', onEnd);
            }
            function onEnd(event: Event) {
              if (
                event.target !== element ||
                (event as TransitionEvent).propertyName !== 'height'
              )
                return;
              cleanup();
              resolve((event as TransitionEvent).elapsedTime);
            }
            element.addEventListener('transitionend', onEnd);
            const trigger = document.getElementById(
              element.getAttribute('aria-labelledby')!,
            );
            trigger!.click();
          }),
      );
      expect(closingTransitionElapsed).toBeCloseTo(0.2);
      await expect(glossary.locator('dd').first()).not.toBeVisible();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await glossaryTrigger.press('Enter');
      await expect(glossary.locator('dd').first()).toBeVisible();
      await expect(panel).toHaveCSS('transition-property', 'none');
      await glossaryTrigger.press('Enter');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const help = page.locator('[data-slot="accordion-item"]').filter({
        has: page.getByRole('button', { name: 'Aide sur les supports' }),
      });
      await expect(
        page.getByRole('button', { name: 'Comprendre les indicateurs' }),
      ).not.toBeVisible();
      const supports = page
        .getByRole('heading', { name: 'Supports suivis' })
        .locator('..')
        .locator('..');
      await supports.screenshot({
        path: testInfo.outputPath(`supports-${width}-${theme}.png`),
      });
      await help.getByRole('button', { name: 'Aide sur les supports' }).focus();
      await page.keyboard.press('Enter');
      await page
        .getByRole('button', { name: 'Comprendre les indicateurs' })
        .click();
      await expect(page.getByRole('dialog').last()).toBeVisible();
      await page.keyboard.press('Escape');
      await page
        .getByRole('button', { name: 'Comprendre les supports' })
        .click();
      await expect(page.getByTestId('account-faq-active-topic')).toHaveText(
        'Supports',
      );
      await page.keyboard.press('Escape');
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  }
});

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
        width: element.clientWidth,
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
        expect(metric.paddingLeft).toBe('20px');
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
  const chartRequests: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.headers()['next-action']) {
      chartRequests.push(request.url());
    }
  });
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
      chartRequests.length = 0;
      await page.goto(getAccountRoute(account.id));
      const refuse = page.getByRole('button', {
        name: /Tout refuser|Refuser/i,
      });
      if (await refuse.isVisible()) await refuse.click();
      const analysis = await settleAnalysis(page);
      expect(chartRequests).toEqual([]);
      await expect(
        analysis.getByText('Évolution du compte', { exact: true }),
      ).toBeVisible();
      await expect(
        analysis.getByText('Répartition du compte', { exact: true }),
      ).toBeVisible();
      const allocationChart = analysis.getByRole('img', {
        name: 'Répartition des supports du compte',
      });
      await expect(allocationChart.locator('.recharts-sector')).toHaveCount(1);
      const evolutionCard = analysis
        .locator('[data-slot="card"]')
        .filter({ hasText: 'Évolution du compte' });
      const allocationCard = analysis
        .locator('[data-slot="card"]')
        .filter({ hasText: 'Répartition du compte' });
      if (width === 1440) {
        const [evolutionHeight, allocationHeight] = await Promise.all([
          evolutionCard.evaluate(
            (element) => element.getBoundingClientRect().height,
          ),
          allocationCard.evaluate(
            (element) => element.getBoundingClientRect().height,
          ),
        ]);
        expect(Math.abs(evolutionHeight - allocationHeight)).toBeLessThan(2);
      }
      await expect(
        evolutionCard.getByText('Supports', { exact: true }),
      ).toHaveCount(0);
      await expect(
        evolutionCard.getByText('Liquidités', { exact: true }),
      ).toHaveCount(0);
      const details = analysis.getByRole('button', {
        name: 'Voir les analyses détaillées',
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
      // The phone layout stacks the account allocation below the evolution chart.
      expect(navDepth).toBeLessThanOrEqual(width === 1440 ? 1024 : 2.3 * 844);
      expect(chartHeight).toBeGreaterThanOrEqual(250);
      await page.evaluate(() => window.scrollTo(0, 0));
      if (process.env.FINAL_FIX_CAPTURES === '1')
        await page.screenshot({
          path: `.superpowers/sdd/2026-08-30-account-detail-visual-redesign/final-fixes-${width}-${theme}.png`,
          fullPage: true,
        });
      await details.click();
      await expect(
        analysis.getByRole('button', {
          name: 'Masquer les analyses détaillées',
        }),
      ).toHaveAttribute('aria-expanded', 'true');
      await expect(
        analysis.locator('[data-slot="skeleton"]:visible'),
      ).toHaveCount(0);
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
