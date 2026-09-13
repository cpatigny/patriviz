import { expect, test } from '@playwright/test';
import { signInWithSeededSession } from './auth-helpers';
import { resetTestAuthState, seedUser } from '../support/test-auth-db';
import {
  deleteSeededWithdrawalReceipts,
  seedWithdrawalReceipt,
  updateSeededWithdrawalReceipt,
} from '../support/withdrawal-fixtures';
import { seedAdminWithdrawalRefund } from '../support/admin-withdrawal-fixtures';

const receiptIds: string[] = [];
test.beforeEach(async () => {
  await resetTestAuthState();
});
test.afterEach(async () => {
  await deleteSeededWithdrawalReceipts(receiptIds.splice(0));
});

test('admin follows declarations from global filters to a user profile in both themes and widths', async ({
  context,
  page,
}, testInfo) => {
  const member = await seedUser({
    email: 'camille-admin-withdrawal@example.test',
    name: 'Camille Exemple',
  });
  for (const failed of [false, true]) {
    const receipt = await seedWithdrawalReceipt({
      userId: member.id,
      profileId: member.profileId,
      email: member.email,
      name: 'Camille Exemple',
    });
    receiptIds.push(receipt.id);
    await updateSeededWithdrawalReceipt(
      receipt.id,
      failed ? 'MANUAL_REVIEW' : 'COMPLETED',
      failed ? 'failed' : 'sent',
    );
    await seedAdminWithdrawalRefund(receipt.id, failed);
  }
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: 'OWNER',
  });
  await page.goto('/admin');
  await page
    .getByRole('heading', { name: 'Suivre les rétractations' })
    .locator('..')
    .locator('..')
    .locator('..')
    .getByRole('link', { name: 'Ouvrir' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Rétractations', exact: true }),
  ).toBeVisible();
  if (await page.getByRole('button', { name: 'Refuser l’analyse' }).isVisible())
    await page.getByRole('button', { name: 'Refuser l’analyse' }).click();
  await page
    .getByLabel('Rechercher une demande')
    .fill('camille-admin-withdrawal');
  await page.getByRole('button', { name: 'Appliquer', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.getByText('Confirmé : 48,00 €')).toBeVisible();
  const failedRow = page
    .getByRole('article')
    .filter({ hasText: 'Vérification manuelle' });
  await failedRow.getByText('Détails de la demande', { exact: true }).click();
  await expect(failedRow.getByText(/Le remboursement a échoué/)).toBeVisible();
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => localStorage.setItem('theme', value), theme);
    await page.reload();
    await expect(page.getByRole('article')).toHaveCount(2);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(
        page.getByRole('heading', { name: 'Rétractations', exact: true }),
      ).toBeVisible();
      await page.screenshot({
        fullPage: true,
        path: testInfo.outputPath(`admin-withdrawals-${theme}-${width}.png`),
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
  await page.getByRole('checkbox', { name: 'À vérifier uniquement' }).check();
  await page.getByRole('button', { name: 'Appliquer', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(
    page.getByRole('article').getByText('Échec d’envoi'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Actualiser le suivi' }).click();
  await expect(
    page.getByRole('article').getByText('Vérification manuelle'),
  ).toBeVisible();
  await page.getByRole('link', { name: member.email, exact: true }).click();
  const section = page.locator('#retractations');
  await expect(section.getByRole('article')).toHaveCount(2);
  await section.screenshot({
    path: testInfo.outputPath('admin-user-withdrawals-dark-mobile.png'),
  });
  await section
    .getByRole('link', { name: 'Voir tout l’historique des rétractations' })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`userId=${member.id}&profileId=${member.profileId}`),
  );
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.getByRole('combobox', { name: 'État du traitement' }).click();
  await page
    .getByRole('option', { name: 'Traitement terminé', exact: true })
    .click();
  await page.getByRole('button', { name: 'Appliquer', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(
    page.getByRole('article').getByText('Traitement terminé', { exact: true }),
  ).toBeVisible();
});

test('admin can reach older declarations without losing the selected user scope', async ({
  context,
  page,
}) => {
  const member = await seedUser({
    email: 'history-admin-withdrawal@example.test',
    name: 'Historique Exemple',
  });
  for (let i = 0; i < 21; i++) {
    const receipt = await seedWithdrawalReceipt({
      userId: member.id,
      profileId: member.profileId,
      email: member.email,
      name: 'Historique Exemple',
    });
    receiptIds.push(receipt.id);
  }
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: 'OWNER',
  });
  await page.goto(
    `/admin/withdrawals?userId=${member.id}&profileId=${member.profileId}`,
  );
  await expect(page.getByRole('article')).toHaveCount(20);
  await page.getByRole('link', { name: 'Demandes plus anciennes' }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page).toHaveURL(/after=/);
  await page.getByRole('link', { name: 'Revenir aux plus récentes' }).click();
  await expect(page.getByRole('article')).toHaveCount(20);
});

test('regular users cannot read the global withdrawal history', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'regular-withdrawal@example.test',
    name: 'Regular',
    role: 'USER',
  });
  await page.goto('/admin/withdrawals');
  await expect(page).not.toHaveURL(/\/admin\/withdrawals/);
  await expect(
    page.getByRole('heading', { name: 'Rétractations', exact: true }),
  ).toHaveCount(0);
});
