import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type React from 'react';

import type { ForceSignOutAdminUserState } from './actions';

const forceSignOutAdminUserActionMock = jest.fn(
  async (): Promise<ForceSignOutAdminUserState> => ({
    message: 'Sessions utilisateur fermées.',
    status: 'success',
  }),
);

jest.mock('@/components/ui/row-actions', () => ({
  RowActionsMenuItem: ({
    children,
    icon,
    onClick,
  }: {
    children: React.ReactNode;
    icon: React.ReactNode;
    onClick: () => void;
  }) => (
    <button type="button" onClick={onClick}>
      {icon}
      {children}
    </button>
  ),
}));

jest.mock('./actions', () => ({
  forceSignOutAdminUserAction: forceSignOutAdminUserActionMock,
  requestAdminUserManagementReauthAction: jest.fn(),
}));

describe('AdminUserForceSignOutForm', () => {
  it('opens the confirmed force sign-out dialog when step-up auth is ready', async () => {
    const { AdminUserForceSignOutForm } =
      await import('./admin-user-force-sign-out-form');

    render(
      <AdminUserForceSignOutForm
        sensitiveAuthReady
        userEmail="viewer@example.com"
        userId="viewer-user"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Déconnecter' }));

    expect(
      screen.getByRole('heading', {
        name: 'Déconnecter cet utilisateur ?',
      }),
    ).toBeVisible();
    expect(screen.getByPlaceholderText('CONFIRMER')).toHaveAccessibleName(
      /Saisissez CONFIRMER/,
    );
    const dialog = screen.getByRole('alertdialog', {
      name: /cet utilisateur/i,
    });
    const submitButton = within(dialog).getByRole('button', {
      name: /connecter/i,
    });

    expect(submitButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Saisissez CONFIRMER/), {
      target: { value: 'CONFIRMER' },
    });

    expect(submitButton).toBeEnabled();
  });
});
