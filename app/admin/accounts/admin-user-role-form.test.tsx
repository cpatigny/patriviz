import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { USER_ROLES } from '@/lib/constants/auth';

import type { UpdateAdminUserRoleState } from './actions';

const updateAdminUserRoleActionMock = jest.fn(
  async (): Promise<UpdateAdminUserRoleState> => ({
    message: 'Rôle utilisateur mis à jour.',
    status: 'success',
  }),
);

jest.mock('./actions', () => ({
  requestAdminUserManagementReauthAction: jest.fn(),
  updateAdminUserRoleAction: updateAdminUserRoleActionMock,
}));

describe('AdminUserRoleForm', () => {
  it('renders a promote action for regular users', async () => {
    const { AdminUserRoleForm } = await import('./admin-user-role-form');

    render(
      <AdminUserRoleForm
        adminCount={1}
        currentRole={USER_ROLES.user}
        currentUserId="admin-user"
        currentUserRole={USER_ROLES.owner}
        sensitiveAuthReady
        userEmail="viewer@example.com"
        userId="viewer-user"
      />,
    );

    expect(screen.getByRole('button', { name: 'Rendre admin' })).toBeEnabled();
  });

  it('requires explicit account confirmation before promoting a user', async () => {
    const { AdminUserRoleForm } = await import('./admin-user-role-form');

    render(
      <AdminUserRoleForm
        adminCount={1}
        currentRole={USER_ROLES.user}
        currentUserId="admin-user"
        currentUserRole={USER_ROLES.owner}
        sensitiveAuthReady
        userEmail="viewer@example.com"
        userId="viewer-user"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Rendre admin' }));

    expect(
      screen.getByRole('heading', {
        name: 'Rendre cet utilisateur administrateur ?',
      }),
    ).toBeVisible();
    const confirmationInput = screen.getByLabelText(/Saisissez CONFIRMER/);

    expect(confirmationInput).toHaveAttribute('name', 'confirmation');
    expect(confirmationInput).toHaveAttribute('placeholder', 'CONFIRMER');
    expect(
      screen.getByRole('button', { name: 'Confirmer le rôle admin' }),
    ).toBeDisabled();

    fireEvent.change(confirmationInput, {
      target: { value: 'CONFIRMER' },
    });

    expect(
      screen.getByRole('button', { name: 'Confirmer le rôle admin' }),
    ).toBeEnabled();
  });

  it('opens directly on confirmation after returning from step-up auth', async () => {
    const { AdminUserRoleForm } = await import('./admin-user-role-form');

    render(
      <AdminUserRoleForm
        adminCount={1}
        currentRole={USER_ROLES.user}
        currentUserId="admin-user"
        currentUserRole={USER_ROLES.owner}
        sensitiveAuthReady
        shouldAutoOpen
        userEmail="viewer@example.com"
        userId="viewer-user"
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Rendre cet utilisateur administrateur ?',
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole('heading', { name: 'Vérification requise' }),
    ).not.toBeInTheDocument();
  });

  it('blocks self-demotion in the UI', async () => {
    const { AdminUserRoleForm } = await import('./admin-user-role-form');

    render(
      <AdminUserRoleForm
        adminCount={2}
        currentRole={USER_ROLES.admin}
        currentUserId="admin-user"
        currentUserRole={USER_ROLES.owner}
        sensitiveAuthReady
        userEmail="owner@example.com"
        userId="admin-user"
      />,
    );

    expect(screen.getByRole('button', { name: 'Rétrograder' })).toBeDisabled();
    expect(
      screen.getByText('Votre propre rôle ne peut pas être modifié ici.'),
    ).toBeVisible();
  });

  it('keeps disabled help visually compact when rendered in table mode', async () => {
    const { AdminUserRoleForm } = await import('./admin-user-role-form');

    render(
      <AdminUserRoleForm
        adminCount={2}
        currentRole={USER_ROLES.admin}
        currentUserId="admin-user"
        currentUserRole={USER_ROLES.owner}
        helperDisplay="tooltip"
        sensitiveAuthReady
        userEmail="owner@example.com"
        userId="admin-user"
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Rétrograder' }),
    ).toHaveAccessibleDescription(
      'Votre propre rôle ne peut pas être modifié ici.',
    );
    expect(
      screen.getByText('Votre propre rôle ne peut pas être modifié ici.'),
    ).toHaveClass('sr-only');
  });

  it('blocks demoting the last admin in the UI', async () => {
    const { AdminUserRoleForm } = await import('./admin-user-role-form');

    render(
      <AdminUserRoleForm
        adminCount={1}
        currentRole={USER_ROLES.admin}
        currentUserId="other-admin"
        currentUserRole={USER_ROLES.owner}
        sensitiveAuthReady
        userEmail="owner@example.com"
        userId="owner-user"
      />,
    );

    expect(screen.getByRole('button', { name: 'Rétrograder' })).toBeDisabled();
    expect(
      screen.getByText('Il doit rester au moins un administrateur.'),
    ).toBeVisible();
  });

  it('blocks demoting the owner role in the UI', async () => {
    const { AdminUserRoleForm } = await import('./admin-user-role-form');

    render(
      <AdminUserRoleForm
        adminCount={2}
        currentRole={USER_ROLES.owner}
        currentUserId="other-admin"
        currentUserRole={USER_ROLES.owner}
        sensitiveAuthReady
        userEmail="owner@example.com"
        userId="owner-user"
      />,
    );

    expect(screen.getByRole('button', { name: 'Rétrograder' })).toBeDisabled();
    expect(
      screen.getByText('Le propriétaire ne peut pas être rétrogradé ici.'),
    ).toBeVisible();
  });

  it('blocks role management for non-owner admins in the UI', async () => {
    const { AdminUserRoleForm } = await import('./admin-user-role-form');

    render(
      <AdminUserRoleForm
        adminCount={2}
        currentRole={USER_ROLES.user}
        currentUserId="admin-user"
        currentUserRole={USER_ROLES.admin}
        sensitiveAuthReady
        userEmail="viewer@example.com"
        userId="viewer-user"
      />,
    );

    expect(screen.getByRole('button', { name: 'Rendre admin' })).toBeDisabled();
    expect(
      screen.getByText(
        'Seul le propriétaire peut modifier les rôles administrateurs.',
      ),
    ).toBeVisible();
  });
});
