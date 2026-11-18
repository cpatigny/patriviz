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

test('private mode hides withdrawal history and disables receipt downloads', async ({
  context,
  page,
}) => {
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

  await page.goto(`/settings/billing/withdrawal?id=${receipt.id}`);
  await expect(page).toHaveURL(/\/settings$/u);
  await expect(page.getByText(receipt.receiptText)).toHaveCount(0);

  const response = await context.request.get(
    `/api/billing/withdrawal/receipt?id=${receipt.id}`,
  );
  expect(response.status()).toBe(410);
  expect(await response.text()).not.toContain(receipt.receiptText);
});

test('private mode closes receipt downloads for guests and other accounts', async ({
  browser,
  context,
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
  const path = `/api/billing/withdrawal/receipt?id=${receipt.id}`;

  const guestResponse = await request.get(path);
  expect(guestResponse.status()).toBe(410);
  expect(await guestResponse.text()).not.toContain(receipt.receiptText);

  const otherContext = await browser.newContext({ baseURL: testBaseUrl });
  try {
    await signInWithSeededSession(otherContext, {
      email: 'withdrawal-receipt-other@example.com',
      name: 'Other Account',
    });
    const otherResponse = await otherContext.request.get(path);
    expect(otherResponse.status()).toBe(410);
    expect(await otherResponse.text()).not.toContain(receipt.receiptText);
  } finally {
    await otherContext.close();
  }
});
