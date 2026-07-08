import { render, screen } from '@testing-library/react';

import { AdminTemporaryTrialForm } from './admin-temporary-trial-form';

jest.mock('./actions', () => ({
  grantTemporaryTrialAction: jest.fn(),
  requestAdminUserManagementReauthAction: jest.fn(),
}));

describe('AdminTemporaryTrialForm', () => {
  it('renders the temporary trial trigger for verified owners', () => {
    render(
      <AdminTemporaryTrialForm
        currentPlan="FREE"
        sensitiveAuthReady
        userEmail="target@example.com"
        userId="user-1"
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Offrir un essai' }),
    ).toBeTruthy();
  });
});
