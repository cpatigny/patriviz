import { expect, type Page } from '@playwright/test';

/** Switches theme through the public keyboard-accessible control after hydration. */
export async function chooseTheme(page: Page, theme: 'Clair' | 'Sombre') {
  const control = page
    .getByRole('button', { name: "Changer l'apparence" })
    .filter({ visible: true })
    .first();
  // Target the hydrated trigger, never the temporary loading button.
  await expect(control).toHaveAttribute('aria-haspopup', 'menu');
  await expect(control).toBeEnabled();
  await control.press('Enter');
  await expect(control).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('menuitem', { name: theme, exact: true }).click();
  await expect(page.locator('html')).toHaveClass(
    new RegExp(theme === 'Clair' ? 'light' : 'dark'),
  );
}
