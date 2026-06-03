import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { USER_ROLES, USER_STATUSES } from '@/lib/constants/auth';

import type { UpdateAdminUserStatusState } from './actions';

const updateAdminUserStatusActionMock = jest.fn(
  async (): Promise<UpdateAdminUserStatusState> => ({
    message: 'Utilisateur banni.',
    status: 'success',
  }),
);

jest.mock('./actions', () => ({
  requestAdminUserManagementReauthAction: jest.fn(),
  updateAdminUserStatusAction: updateAdminUserStatusActionMock,
}));

describe('AdminUserStatusForm', () => {
  it('renders a ban action for active regular users', async () => {
    const { AdminUserStatusForm } = await import('./admin-user-status-form');

    render(
      <AdminUserStatusForm
        currentRole={USER_ROLES.user}
        currentStatus={USER_STATUSES.active}
        currentUserId="admin-user"
        sensitiveAuthReady
        userEmail="viewer@example.com"
        userId="viewer-user"
      />,
    );

    expect(screen.getByRole('button', { name: 'Bannir' })).toBeEnabled();
  });

  it('enables ban submission only after exact confirmation text', async () => {
    const { AdminUserStatusForm } = await import('./admin-user-status-form');

    render(
      <AdminUserStatusForm
        currentRole={USER_ROLES.user}
        currentStatus={USER_STATUSES.active}
        currentUserId="admin-user"
        sensitiveAuthReady
        userEmail="viewer@example.com"
        userId="viewer-user"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Bannir' }));

    expect(
      screen.getByRole('button', { name: 'Bannir le compte' }),
    ).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Saisissez CONFIRMER/), {
      target: { value: 'CONFIRMER' },
    });

    expect(
      screen.getByRole('button', { name: 'Bannir le compte' }),
    ).toBeEnabled();
  });

  it('requires ban reason and subscription handling context in the confirmation dialog', async () => {
    const { AdminUserStatusForm } = await import('./admin-user-status-form');

    render(
      <AdminUserStatusForm
        currentRole={USER_ROLES.user}
        currentStatus={USER_STATUSES.active}
        currentUserId="admin-user"
        sensitiveAuthReady
        userEmail="viewer@example.com"
        userId="viewer-user"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Bannir' }));

    expect(screen.getByText('Motif de suspension')).toBeVisible();
    expect(screen.getByText('Traitement de l’abonnement')).toBeVisible();
    expect(screen.getByText('Remboursement prorata')).toBeVisible();
    expect(screen.getByText(/Note interne optionnelle/)).toBeVisible();
  });

  it('renders a reactivate action for banned users', async () => {
    const { AdminUserStatusForm } = await import('./admin-user-status-form');

    render(
      <AdminUserStatusForm
        currentRole={USER_ROLES.user}
        currentStatus={USER_STATUSES.banned}
        currentUserId="admin-user"
        sensitiveAuthReady
        userEmail="viewer@example.com"
        userId="viewer-user"
      />,
    );

    expect(screen.getByRole('button', { name: 'Réactiver' })).toBeEnabled();
  });

  it('blocks banning an admin before demotion', async () => {
    const { AdminUserStatusForm } = await import('./admin-user-status-form');

    render(
      <AdminUserStatusForm
        currentRole={USER_ROLES.admin}
        currentStatus={USER_STATUSES.active}
        currentUserId="owner-user"
        sensitiveAuthReady
        userEmail="admin@example.com"
        userId="admin-user"
      />,
    );

    expect(screen.getByRole('button', { name: 'Bannir' })).toBeDisabled();
    expect(
      screen.getByText('Rétrogradez ce compte avant de le bannir.'),
    ).toBeVisible();
  });
});
