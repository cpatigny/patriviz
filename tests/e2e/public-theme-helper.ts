import { expect, type Page } from '@playwright/test';

/** Switches theme through the public keyboard-accessible control after hydration. */
export async function chooseTheme(page: Page, theme: 'Clair' | 'Sombre') {
  const control = page
    .getByRole('button', { name: "Changer l'apparence" })
    .filter({ visible: true })
    .first();
  await expect(control).toBeEnabled();
  await control.focus();
  await expect(control).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: theme, exact: true }).click();
  await expect(page.locator('html')).toHaveClass(
    new RegExp(theme === 'Clair' ? 'light' : 'dark'),
  );
}
