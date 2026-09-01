import { expect, type Page } from '@playwright/test';

export type AccountDetailTab =
  | 'Mouvements'
  | 'Opérations'
  | 'Actifs'
  | 'Soldes'
  | 'Soldes relevés'
  | 'Supports'
  | 'Valeurs'
  | 'Valorisations';

const ACCOUNT_DETAIL_TAB_VALUES = {
  Mouvements: 'transactions',
  Opérations: 'transactions',
  Actifs: 'positions',
  Soldes: 'positions',
  'Soldes relevés': 'valuations',
  Supports: 'positions',
  Valeurs: 'positions',
  Valorisations: 'valuations',
} as const satisfies Record<AccountDetailTab, string>;

/**
 * Opens an account-detail tab through the stable tab data attribute.
 *
 * @param page - Playwright page under test.
 * @param tabName - Visible account-detail tab name.
 */
export async function openAccountDetailTab(
  page: Page,
  tabName: AccountDetailTab,
) {
  const desktopTab = page.locator(getAccountDetailTabSelector(tabName));
  const usesDesktopNavigation = await page.evaluate(
    () => window.matchMedia('(min-width: 640px)').matches,
  );

  if (usesDesktopNavigation) {
    await desktopTab.click();
  } else {
    const mobileTrigger = page.getByRole('button', { name: /^Section :/ });

    await expect(mobileTrigger).toBeVisible();

    if ((await mobileTrigger.textContent()) !== `Section : ${tabName}`) {
      await mobileTrigger.click();
      await page.getByRole('link', { name: tabName, exact: true }).click();
    }
  }

  await expectActiveAccountDetailTab(page, tabName);
  await expect(page.getByRole('tabpanel', { name: tabName })).toBeVisible();
  await expect(
    page.locator(
      `[data-account-detail-content][data-hydrated-account-detail-tab="${ACCOUNT_DETAIL_TAB_VALUES[tabName]}"]`,
    ),
  ).toBeVisible();
}

/**
 * Asserts that an account-detail tab is selected.
 *
 * @param page - Playwright page under test.
 * @param tabName - Visible account-detail tab name.
 */
export async function expectActiveAccountDetailTab(
  page: Page,
  tabName: AccountDetailTab,
) {
  const desktopTab = page.locator(getAccountDetailTabSelector(tabName));
  const usesDesktopNavigation = await page.evaluate(
    () => window.matchMedia('(min-width: 640px)').matches,
  );

  if (usesDesktopNavigation) {
    await expect(desktopTab).toHaveAttribute('aria-selected', 'true');
  } else {
    await expect(
      page.getByRole('button', { name: `Section : ${tabName}` }),
    ).toBeVisible();
  }
}

/**
 * Builds the stable selector used by account-detail tab controls.
 *
 * @param tabName - Visible account-detail tab name.
 * @returns CSS selector targeting the tab.
 */
export function getAccountDetailTabSelector(tabName: AccountDetailTab) {
  return `[data-account-detail-tab="${ACCOUNT_DETAIL_TAB_VALUES[tabName]}"]`;
}
