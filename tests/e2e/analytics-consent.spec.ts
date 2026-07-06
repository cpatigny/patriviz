import { expect, test, type Page } from '@playwright/test';

const POSTHOG_EU_HOST = 'eu.i.posthog.com';
const POSTHOG_EU_ASSET_HOST = 'eu-assets.i.posthog.com';
const POSTHOG_EU_HOSTS = new Set([POSTHOG_EU_HOST, POSTHOG_EU_ASSET_HOST]);

test.describe('analytics consent', () => {
  test('does not contact PostHog with an outdated granted consent version', async ({
    context,
    page,
  }) => {
    const posthogRequests = await collectPostHogRequests(page);

    await context.addCookies([
      {
        name: 'patriviz_analytics_consent',
        url: 'http://127.0.0.1:3001',
        value: encodeURIComponent(
          JSON.stringify({
            status: 'granted',
            version: 'analytics-consent-v1',
          }),
        ),
      },
    ]);

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(
      page.getByRole('region', { name: 'Choix de confidentialité' }),
    ).toBeVisible();
    expect(posthogRequests()).toEqual([]);
  });

  test('does not contact PostHog before consent or after denial', async ({
    page,
  }) => {
    const posthogRequests = await collectPostHogRequests(page);

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(
      page.getByRole('region', { name: 'Choix de confidentialité' }),
    ).toBeVisible();
    expect(posthogRequests()).toEqual([]);

    await page
      .getByRole('button', { name: 'Refuser les statistiques' })
      .click();
    await expect(
      page.getByRole('region', { name: 'Choix de confidentialité' }),
    ).toBeHidden();

    await page.reload();
    await expect(
      page.getByRole('region', { name: 'Choix de confidentialité' }),
    ).toBeHidden();
    await page.waitForTimeout(500);

    expect(posthogRequests()).toEqual([]);
  });

  test('sends analytics only to the configured EU host after consent', async ({
    page,
  }) => {
    const posthogRequests = await collectPostHogRequests(page);

    await page.goto('/');
    await page
      .getByRole('button', { name: 'Autoriser les statistiques' })
      .click();
    await expect(
      page.getByRole('region', { name: 'Choix de confidentialité' }),
    ).toBeHidden();

    await page.reload();
    await expect(
      page.getByRole('region', { name: 'Choix de confidentialité' }),
    ).toBeHidden();

    await page
      .getByRole('link', { name: 'Commencer gratuitement' })
      .first()
      .evaluate((element) => {
        element.addEventListener(
          'click',
          (event) => {
            event.preventDefault();
          },
          { capture: true, once: true },
        );
      });

    await page
      .getByRole('link', { name: 'Commencer gratuitement' })
      .first()
      .click();
    await page.waitForTimeout(1000);

    expect(posthogRequests().length).toBeGreaterThan(0);
    expect(
      posthogRequests().every((url) => POSTHOG_EU_HOSTS.has(new URL(url).host)),
    ).toBe(true);
    expect(
      posthogRequests().some((url) => url.includes('us.i.posthog.com')),
    ).toBe(false);
    expect(
      posthogRequests().some((url) => url.includes('us-assets.i.posthog.com')),
    ).toBe(false);
  });
});

async function collectPostHogRequests(page: Page) {
  const urls: string[] = [];

  await page.route('**/*', async (route) => {
    const url = route.request().url();

    if (url.includes('posthog.com')) {
      urls.push(url);
      await route.abort();
      return;
    }

    await route.continue();
  });

  return () => [...urls];
}
