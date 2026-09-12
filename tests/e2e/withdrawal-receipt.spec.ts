import { expect, test } from '@playwright/test';

import {
  resetPortfolioAccountsE2EState,
  signInWithSeededSession,
} from './portfolio-accounts-helpers';
import {
  deleteSeededWithdrawalReceipts,
  seedWithdrawalReceipt,
} from '../support/withdrawal-fixtures';
import { testBaseUrl } from '../support/test-db-lifecycle';

const seededReceiptIds: string[] = [];

test.beforeEach(async () => {
  await resetPortfolioAccountsE2EState();
});

test.afterEach(async () => {
  await deleteSeededWithdrawalReceipts(seededReceiptIds.splice(0));
});

test('owner sees and downloads an existing withdrawal receipt without Stripe access', async ({
  context,
  page,
}, testInfo) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'withdrawal-receipt-owner@example.com',
    name: 'Receipt Owner',
  });
  const receipt = await seedWithdrawalReceipt({
    profileId: user.profileId,
    userId: user.id,
    email: user.email,
    name: 'Receipt Owner',
  });
  seededReceiptIds.push(receipt.id);

  await page.goto('/settings/billing/withdrawal');

  await expect(
    page.getByRole('heading', { name: 'Se rétracter de mon abonnement' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Rétractation enregistrée' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Télécharger l’accusé de réception' }),
  ).toHaveAttribute('href', `/api/billing/withdrawal/receipt?id=${receipt.id}`);
  await page.getByRole('button', { name: 'Refuser l’analyse' }).click();
  const withdrawalSurface = page.locator('main').first();
  await withdrawalSurface.screenshot({
    path: testInfo.outputPath('withdrawal-receipt-light-desktop.png'),
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await withdrawalSurface.screenshot({
    path: testInfo.outputPath('withdrawal-receipt-light-mobile.png'),
  });
  await page.evaluate(() => localStorage.setItem('theme', 'dark'));
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/u);
  await withdrawalSurface.screenshot({
    path: testInfo.outputPath('withdrawal-receipt-dark-mobile.png'),
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await withdrawalSurface.screenshot({
    path: testInfo.outputPath('withdrawal-receipt-dark-desktop.png'),
  });

  const download = await context.request.get(
    `/api/billing/withdrawal/receipt?id=${receipt.id}`,
    { timeout: 10_000 },
  );
  expect(download.status()).toBe(200);
  expect(download.headers()['content-type']).toContain('text/plain');
  expect(download.headers()['content-disposition']).toContain('attachment;');
  expect(await download.text()).toBe(receipt.receiptText);
});

test('a second account cannot view or download another account’s receipt', async ({
  browser,
  context,
  page,
  request,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'withdrawal-receipt-private@example.com',
    name: 'Private Receipt Owner',
  });
  const receipt = await seedWithdrawalReceipt({
    profileId: user.profileId,
    userId: user.id,
    email: user.email,
    name: 'Private Receipt Owner',
  });
  seededReceiptIds.push(receipt.id);

  expect(
    (
      await request.get(`/api/billing/withdrawal/receipt?id=${receipt.id}`)
    ).status(),
  ).toBe(401);

  const otherContext = await browser.newContext({ baseURL: testBaseUrl });
  try {
    await signInWithSeededSession(otherContext, {
      email: 'withdrawal-receipt-other@example.com',
      name: 'Other Account',
    });
    const otherPage = await otherContext.newPage();
    await otherPage.goto('/settings/billing/withdrawal');

    await expect(
      otherPage.getByText(
        'Aucun abonnement éligible ne peut être confirmé automatiquement.',
      ),
    ).toBeVisible();
    await expect(otherPage.getByText('Private Receipt Owner')).toHaveCount(0);
    const forbidden = await otherContext.request.get(
      `/api/billing/withdrawal/receipt?id=${receipt.id}`,
    );
    expect(forbidden.status()).toBe(404);
    expect(await forbidden.text()).not.toContain(receipt.receiptText);
  } finally {
    await otherContext.close();
  }

  await page.goto('/settings/billing/withdrawal');
  await expect(
    page.getByRole('heading', { name: 'Rétractation enregistrée' }),
  ).toBeVisible();
});
