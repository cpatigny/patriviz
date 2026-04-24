import { expect, test } from '@playwright/test';

test('unauthenticated users are redirected to the login page', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/login(\?|$)/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Sign in to Patriviz',
  );
  await expect(
    page.getByRole('button', {
      name: 'Sign in with Google',
    }),
  ).toBeVisible();
  await expect(
    page.getByText('Only approved accounts can sign in.'),
  ).toBeVisible();
});
