import { render, screen } from '@testing-library/react';

import { AdminFreeSubscriptionForm } from './admin-free-subscription-form';

jest.mock('./actions', () => ({
  grantFreeSubscriptionAction: jest.fn(),
  requestAdminUserManagementReauthAction: jest.fn(),
}));

describe('AdminFreeSubscriptionForm', () => {
  it('renders the permanent free subscription trigger for verified owners', () => {
    render(
      <AdminFreeSubscriptionForm
        currentPlan="FREE"
        sensitiveAuthReady
        userEmail="target@example.com"
        userId="user-1"
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Offrir un abonnement' }),
    ).not.toBeNull();
  });
});
