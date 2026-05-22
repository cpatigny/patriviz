import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react';

import type { DeleteAdminUserState } from './actions';

const deleteAdminUserActionMock = jest.fn(
  async (): Promise<DeleteAdminUserState> => ({
    message: null,
    status: 'idle',
  }),
);

jest.mock('./actions', () => ({
  deleteAdminUserAction: deleteAdminUserActionMock,
  requestAdminUserManagementReauthAction: jest.fn(),
}));

describe('AdminUserDeleteForm', () => {
  it('opens the confirmed deletion dialog when step-up auth is ready', async () => {
    const { AdminUserDeleteForm } = await import('./admin-user-delete-form');

    render(
      <AdminUserDeleteForm
        sensitiveAuthReady
        userEmail="viewer@example.com"
        userId="viewer-user"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Supprimer le compte' }),
    );

    expect(
      screen.getByRole('heading', {
        name: 'Supprimer définitivement ce compte ?',
      }),
    ).toBeVisible();
    expect(screen.getByPlaceholderText('SUPPRIMER')).toHaveAccessibleName(
      /Saisissez SUPPRIMER/,
    );
    const dialog = screen.getByRole('alertdialog', {
      name: /Supprimer définitivement ce compte/i,
    });
    const submitButton = within(dialog).getByRole('button', {
      name: /Supprimer définitivement/i,
    });

    expect(submitButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Saisissez SUPPRIMER/), {
      target: { value: 'SUPPRIMER' },
    });

    expect(submitButton).toBeEnabled();
  });
});
