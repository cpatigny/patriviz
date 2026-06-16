import { render, screen } from '@testing-library/react';

import { AdminAccountRecoveryForm } from './admin-account-recovery-form';

jest.mock('./actions', () => ({
  recoverAccountAccessAction: jest.fn(),
  requestAdminUserManagementReauthAction: jest.fn(),
}));

describe('AdminAccountRecoveryForm', () => {
  it('renders the account recovery trigger for verified owners', () => {
    render(
      <AdminAccountRecoveryForm
        sensitiveAuthReady
        sourceUserEmail="source@example.com"
        sourceUserId="user-1"
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Récupérer l’accès' }),
    ).not.toBeNull();
  });

  it('renders evidence note length constraints', () => {
    render(
      <AdminAccountRecoveryForm
        sensitiveAuthReady
        shouldAutoOpen
        sourceUserEmail="source@example.com"
        sourceUserId="user-1"
      />,
    );

    expect(screen.getByText('Minimum 12 caractères.')).not.toBeNull();
    expect(
      screen.getByLabelText('Note de preuve').getAttribute('minLength'),
    ).toBe('12');
    expect(
      screen.getByLabelText('Note de preuve').getAttribute('maxLength'),
    ).toBe('1000');
    expect(
      screen
        .getByLabelText('ID utilisateur du nouveau compte')
        .getAttribute('placeholder'),
    ).toBe('ID utilisateur, pas ID profil');
    expect(
      screen.getByText(/Copiez la valeur “ID utilisateur”/u),
    ).not.toBeNull();
  });
});
