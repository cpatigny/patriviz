import { expect, test } from '@playwright/test';
import { signInWithSeededSession } from './auth-helpers';

declare global {
  interface Window {
    curveMotionProbe: { partialDraws: number; geometryChanges: number };
  }
}

for (const width of [390, 1280]) {
  test.describe(`curves at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        window.curveMotionProbe = { partialDraws: 0, geometryChanges: 0 };
        new MutationObserver((mutations) => {
          for (const mutation of mutations) {
            const path = mutation.target;
            if (
              !(path instanceof SVGPathElement) ||
              !path.matches('.recharts-line-curve')
            )
              continue;
            if (mutation.attributeName === 'd')
              window.curveMotionProbe.geometryChanges += 1;
            if (mutation.attributeName !== 'stroke-dasharray') continue;
            const drawn = Number.parseFloat(
              path.getAttribute('stroke-dasharray') ?? '',
            );
            const length = path.getTotalLength();
            if (drawn > 1 && drawn < length - 1)
              window.curveMotionProbe.partialDraws += 1;
          }
        }).observe(document, {
          subtree: true,
          attributes: true,
          attributeFilter: ['stroke-dasharray', 'd'],
        });
      });
    });

    test('draws curves progressively and animates period changes', async ({
      page,
      context,
    }) => {
      await signInWithSeededSession(context, {
        email: `curve-motion-${width}@example.test`,
      });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/demo');
      const curve = page.locator('.recharts-line-curve').first();
      await expect(curve).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => window.curveMotionProbe.partialDraws))
        .toBeGreaterThan(2);
      await expect
        .poll(() =>
          curve.evaluate((path) => {
            const drawn = Number.parseFloat(
              path.getAttribute('stroke-dasharray') ?? '',
            );
            return (
              path instanceof SVGPathElement &&
              drawn >= path.getTotalLength() - 1
            );
          }),
        )
        .toBe(true);
      await page.evaluate(() => {
        window.curveMotionProbe.geometryChanges = 0;
      });
      await page
        .getByRole('group', {
          name: 'Période du graphique patrimoine',
          exact: true,
        })
        .getByRole('button', { name: '6M', exact: true })
        .click();
      await expect
        .poll(() =>
          page.evaluate(() => window.curveMotionProbe.geometryChanges),
        )
        .toBeGreaterThan(2);
    });

    test('shows complete curves immediately with reduced motion', async ({
      page,
      context,
    }) => {
      await signInWithSeededSession(context, {
        email: `curve-reduced-${width}@example.test`,
      });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/demo');
      const curve = page.locator('.recharts-line-curve').first();
      await expect(curve).toBeVisible();
      await expect
        .poll(() =>
          curve.evaluate((path) => {
            const dash = path.getAttribute('stroke-dasharray');
            return (
              dash === null ||
              // SVG treats an all-zero dash pattern as an unbroken stroke.
              dash
                .split(/[ ,]+/u)
                .every((value) => Number.parseFloat(value) === 0) ||
              (path instanceof SVGPathElement &&
                Number.parseFloat(dash) >= path.getTotalLength() - 1)
            );
          }),
        )
        .toBe(true);
      await expect(
        page.getByRole('group', {
          name: 'Période du graphique patrimoine',
          exact: true,
        }),
      ).toBeVisible();
      expect(
        await page.evaluate(() => window.curveMotionProbe.partialDraws),
      ).toBe(0);
    });
  });
}
