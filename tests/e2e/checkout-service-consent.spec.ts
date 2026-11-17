import { expect, test } from '@playwright/test';

import {
  resetPortfolioAccountsE2EState,
  signInWithSeededSession,
} from './portfolio-accounts-helpers';

test.beforeEach(async () => {
  await resetPortfolioAccountsE2EState();
});

test('private users cannot reach historical checkout or create a Stripe session', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'private-checkout@example.test',
  });
  await page.goto('/checkout/plan?plan=PRO');
  await expect(page).toHaveURL(/\/settings$/u);

  const termsResponse = await page.request.get('/subscription-terms', {
    maxRedirects: 0,
  });
  expect(termsResponse.status()).toBe(404);

  const response = await page.request.post('/api/billing/checkout', {
    data: { plan: 'PRO', immediateServiceConsent: true },
    headers: { origin: 'http://127.0.0.1:3001' },
  });
  expect(response.status()).toBe(410);
  expect(await response.json()).toMatchObject({
    message: 'Les paiements ne sont pas disponibles.',
  });
});

test('private users cannot open the historical customer portal', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'private-portal@example.test',
  });
  const response = await page.request.post('/api/billing/portal', {
    data: {},
    headers: { origin: 'http://127.0.0.1:3001' },
  });
  expect(response.status()).toBe(410);
});
