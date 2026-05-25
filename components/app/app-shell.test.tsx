import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { USER_ROLES } from '@/lib/constants/auth';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';

jest.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
}));

jest.mock('next-auth/react', () => ({
  signOut: jest.fn(),
}));

jest.mock('@/components/auth/sign-out-button', () => ({
  SignOutButton: () => <button type="button">Se déconnecter</button>,
}));

jest.mock('@/components/auth/sign-out-menu-item', () => ({
  SignOutMenuItem: () => <button type="button">Se déconnecter</button>,
}));

describe('AppShell', () => {
  it('shows a dedicated theme button in the visible app header', async () => {
    const { AppShell } = await import('./app-shell');

    render(
      <AppShell
        user={{
          email: 'user@example.com',
          id: 'user-id',
          isAdmin: false,
          name: 'Clément',
          role: USER_ROLES.user,
        }}
      >
        <main>Tableau</main>
      </AppShell>,
    );

    expect(
      screen.getAllByRole('button', {
        name: APP_SHELL_COPY.themeButtonLabel,
      }).length,
    ).toBeGreaterThan(0);
  });
});
