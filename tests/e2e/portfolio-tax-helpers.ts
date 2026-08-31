import { expect, type Page } from '@playwright/test';

import {
  applyPortfolioTaxImportBatchFixture,
  resetTestAuthState,
  stagePortfolioTaxImportCsvFixture,
} from '../support/test-auth-db';

let pendingTaxImportFileName = '';
let pendingTaxImportBatchId = '';

/**
 * Resets database state and route-local pending tax import helpers.
 */
export async function resetPortfolioTaxE2EState() {
  pendingTaxImportBatchId = '';
  pendingTaxImportFileName = '';
  await resetTestAuthState();
}

/**
 * Returns the dashboard tax details card locator.
 *
 * @param page - Playwright page under test.
 */
export function dashboardKpiDetailsCard(page: Page) {
  return page.locator('#analysis-fiscalite');
}

/**
 * Opens the dashboard tax details disclosure.
 *
 * @param page - Playwright page under test.
 */
export async function openDashboardTaxDetails(page: Page) {
  const trigger = dashboardKpiDetailsCard(page)
    .getByRole('button', {
      name: /Comprendre l.estimation|D.tail fiscal|M.thode fiscale|Voir pourquoi/i,
    })
    .first();

  await trigger.click();
}

/**
 * Fills the fiscal import filename, opening the import panel when needed.
 *
 * @param page - Playwright page under test.
 * @param fileName - Filename to put in the import form.
 */
export async function fillTaxImportFileName(page: Page, fileName: string) {
  const fileNameInput = page.getByLabel('Nom du fichier');

  if (!(await fileNameInput.isVisible())) {
    await openTaxImportPanel(page);
  }

  await expect(fileNameInput).toBeVisible();
  await fileNameInput.fill(fileName);
  pendingTaxImportFileName = fileName;
}

/**
 * Stages the fiscal import currently present in the UI through the DB fixture.
 *
 * @param page - Playwright page under test.
 */
export async function prepareTaxImport(page: Page) {
  const importForm = page.locator('form').filter({
    has: page.getByLabel('Nom du fichier'),
  });
  const accountId = await importForm
    .locator('input[name="accountId"]')
    .inputValue();
  const fileName =
    (await importForm.locator('input[name="fileName"]').inputValue()) || null;
  const text = await importForm
    .locator('textarea[name="csvText"]')
    .inputValue();

  if (await importForm.getByLabel(/CSV crypto/).isVisible()) {
    const batch = await stagePortfolioTaxImportCsvFixture({
      accountId,
      fileName,
      kind: 'crypto',
      text,
    });
    pendingTaxImportBatchId = batch.id;
  } else if (await importForm.getByLabel(/CSV CTO/).isVisible()) {
    const batch = await stagePortfolioTaxImportCsvFixture({
      accountId,
      fileName,
      kind: 'brokerage',
      text,
    });
    pendingTaxImportBatchId = batch.id;
  } else if (await importForm.getByLabel(/CSV assurance-vie/).isVisible()) {
    const batch = await stagePortfolioTaxImportCsvFixture({
      accountId,
      fileName,
      kind: 'lifeInsurance',
      text,
    });
    pendingTaxImportBatchId = batch.id;
  } else if (await importForm.getByLabel(/CSV .pargne salariale/).isVisible()) {
    const batch = await stagePortfolioTaxImportCsvFixture({
      accountId,
      fileName,
      kind: 'employeeSavings',
      text,
    });
    pendingTaxImportBatchId = batch.id;
  } else {
    throw new Error('Unable to detect fiscal import CSV type');
  }

  if (pendingTaxImportFileName) {
    await reloadAndOpenTaxImportPanel(page);
    await expect(
      page.getByText(new RegExp(escapeRegExp(pendingTaxImportFileName))),
    ).toBeVisible({ timeout: 15_000 });
  }
}

/**
 * Applies the fiscal import batch most recently staged by prepareTaxImport.
 *
 * @param page - Playwright page under test.
 */
export async function applyPendingTaxImport(page: Page) {
  if (!pendingTaxImportBatchId) {
    throw new Error('No pending tax import batch to apply');
  }

  await applyPortfolioTaxImportBatchFixture(pendingTaxImportBatchId);
  await reloadAndOpenTaxImportPanel(page);
}

/**
 * Reloads the current page with a cache-busting query parameter.
 *
 * @param page - Playwright page under test.
 */
export async function reloadCurrentPage(page: Page) {
  const currentUrl = new URL(page.url());
  currentUrl.searchParams.set('e2eRefresh', Date.now().toString());
  await page.goto(currentUrl.toString());
}

/**
 * Reloads the current page and opens the fiscal import panel.
 *
 * @param page - Playwright page under test.
 */
export async function reloadAndOpenTaxImportPanel(page: Page) {
  await reloadCurrentPage(page);
  await openTaxImportPanel(page);
}

/**
 * Opens the fiscal import panel and waits for its filename input.
 *
 * @param page - Playwright page under test.
 */
export async function openTaxImportPanel(page: Page) {
  const fiscalTab = page.getByRole('tab', { name: 'Fiscalité', exact: true });

  if ((await fiscalTab.getAttribute('aria-selected')) !== 'true') {
    await fiscalTab.click();
    await expect(
      page.getByRole('tabpanel', { name: 'Fiscalité' }),
    ).toBeVisible();
  }

  const importTrigger = page
    .getByRole('button', { name: /Importer un fichier/i })
    .first();

  await expect(importTrigger).toBeVisible({ timeout: 5_000 });
  await importTrigger.click();

  await expect(page.getByLabel('Nom du fichier')).toBeVisible({
    timeout: 5_000,
  });
}

/**
 * Opens the first fiscal details disclosure on an account page.
 *
 * @param page - Playwright page under test.
 */
export async function openFirstAccountFiscalDetails(page: Page) {
  await page
    .getByRole('button', { name: /Voir le d.*tail fiscal/i })
    .first()
    .click();
}

/**
 * Escapes user-visible text before constructing a regular expression.
 *
 * @param value - Text to escape.
 * @returns Regex-safe text.
 */
export function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Opens the dashboard details for non-estimable current wealth accounts.
 *
 * @param page - Playwright page under test.
 */
export async function openCurrentWealthNonEstimableDetails(page: Page) {
  await openDashboardTaxDetails(page);

  if (!(await page.getByText('Comptes non estimables').isVisible())) {
    await openDashboardTaxDetails(page);
  }

  await expect(page.getByText('Comptes non estimables')).toBeVisible();
}
