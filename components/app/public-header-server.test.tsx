import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { USER_ROLES } from '@/lib/constants/auth';

const mockAuth =
  jest.fn<
    () => Promise<{ user: { email: string; id: string; name: string } }>
  >();
const mockGetPersistedUserDisplayName =
  jest.fn<(userId: string) => Promise<string | null>>();
const mockGetPersistedUserRole = jest.fn<(userId: string) => Promise<string>>();

jest.mock('@/auth', () => ({
  auth: () => mockAuth(),
}));

jest.mock('@/lib/auth/user-role', () => ({
  getPersistedUserDisplayName: (userId: string) =>
    mockGetPersistedUserDisplayName(userId),
  getPersistedUserRole: (userId: string) => mockGetPersistedUserRole(userId),
}));

jest.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

jest.mock('./authenticated-public-header-menu', () => ({
  AuthenticatedPublicHeaderMenu: () => <a href="/dashboard">Tableau de bord</a>,
}));

describe('PublicHeaderServer', () => {
  it('uses the authenticated menu when a public page has an active session', async () => {
    const { PublicHeaderServer } = await import('./public-header-server');

    mockAuth.mockResolvedValue({
      user: {
        email: 'user@example.com',
        id: 'user-id',
        name: 'Clément',
      },
    });
    mockGetPersistedUserDisplayName.mockResolvedValue('Clément');
    mockGetPersistedUserRole.mockResolvedValue(USER_ROLES.user);

    render(await PublicHeaderServer());

    expect(
      screen.getByRole('link', { name: 'Tableau de bord' }),
    ).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('link', { name: 'Connexion' })).toBeNull();
  });
});
