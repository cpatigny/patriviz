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
            version: 'analytics-consent-v3',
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

    await page.getByRole('button', { name: 'Refuser l’analyse' }).click();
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
    await page.getByRole('button', { name: 'Autoriser l’analyse' }).click();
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

  test('keeps bounded campaign attribution only after consent and clears it on withdrawal', async ({
    page,
    context,
  }) => {
    await collectPostHogRequests(page);
    await page.goto(
      '/alternative-excel-suivi-patrimoine?utm_source=google&utm_medium=cpc&utm_campaign=excel&gclid=secret-test-value',
    );
    expect(
      (await context.cookies()).find(
        (cookie) => cookie.name === 'patriviz_acquisition',
      ),
    ).toBeUndefined();
    await page.getByRole('button', { name: 'Autoriser l’analyse' }).click();
    await expect
      .poll(
        async () =>
          (await context.cookies()).find(
            (cookie) => cookie.name === 'patriviz_acquisition',
          )?.value,
      )
      .toBeTruthy();
    const stored = (await context.cookies()).find(
      (cookie) => cookie.name === 'patriviz_acquisition',
    )!;
    expect(JSON.parse(decodeURIComponent(stored.value))).toEqual({
      version: 'analytics-consent-v4',
      attribution: {
        campaign_source: 'google',
        campaign_medium: 'cpc',
        campaign_name: 'excel',
      },
    });
    await page
      .getByRole('link', { name: 'Essayer une alternative à Excel' })
      .first()
      .click();
    await expect(page).toHaveURL(/\/login$/);
    expect(
      (await context.cookies()).find(
        (cookie) => cookie.name === 'patriviz_acquisition',
      )?.value,
    ).toBe(stored.value);
    await page
      .getByRole('button', { name: 'Gérer mes préférences de confidentialité' })
      .click();
    await page.getByRole('button', { name: 'Refuser l’analyse' }).click();
    expect(
      (await context.cookies()).find(
        (cookie) => cookie.name === 'patriviz_acquisition',
      ),
    ).toBeUndefined();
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
