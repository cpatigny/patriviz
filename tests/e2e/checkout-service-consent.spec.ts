import { expect, test } from '@playwright/test';

import {
  resetPortfolioAccountsE2EState,
  seedCheckoutLegalAcceptance,
  signInWithSeededSession,
} from './portfolio-accounts-helpers';

test.beforeEach(async () => {
  await resetPortfolioAccountsE2EState();
});

test('checkout requires separate terms and immediate-service declarations', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'checkout-new-consent@example.com',
    name: 'Checkout Consent',
  });
  await page.goto('/checkout/plan?plan=ESSENTIAL');

  const continueButton = page.getByRole('button', {
    name: 'Continuer vers le paiement',
  });
  const terms = page.getByRole('checkbox', {
    name: /Accepter les conditions avant paiement/u,
  });
  const service = page.getByRole('checkbox', { name: /exécution immédiate/u });

  await expect(terms).not.toBeChecked();
  await expect(service).not.toBeChecked();
  await expect(continueButton).toBeDisabled();
  await terms.click();
  await expect(continueButton).toBeDisabled();
  await service.click();
  await expect(continueButton).toBeEnabled();
  await expect(
    page.getByText(/montant proportionnel au service fourni/u),
  ).toBeVisible();
  await expect(page.getByText(/prix réellement payé/u)).toBeVisible();
});

test('previous terms acceptance still requires new service consent and sends it', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'checkout-return-consent@example.com',
    name: 'Returning Checkout Consent',
  });
  await seedCheckoutLegalAcceptance({
    profileId: user.profileId,
    userId: user.id,
  });
  await page.route('**/api/billing/checkout', async (route) => {
    await route.fulfill({
      body: JSON.stringify({ message: 'Session de test interrompue.' }),
      contentType: 'application/json',
      status: 400,
    });
  });
  await page.goto('/checkout/plan?plan=PRO&interval=annual');

  const continueButton = page.getByRole('button', {
    name: 'Continuer vers le paiement',
  });
  const service = page.getByRole('checkbox', { name: /exécution immédiate/u });
  await expect(
    page.getByRole('checkbox', {
      name: /Accepter les conditions avant paiement/u,
    }),
  ).toHaveCount(0);
  await expect(service).not.toBeChecked();
  await expect(continueButton).toBeDisabled();

  await service.click();
  const requestPromise = page.waitForRequest('**/api/billing/checkout');
  await continueButton.click();
  const request = await requestPromise;
  expect(request.postDataJSON()).toEqual({
    billingInterval: 'annual',
    immediateServiceConsent: true,
    plan: 'PRO',
  });
});
