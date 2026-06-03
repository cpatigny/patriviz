import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { USER_ROLES, USER_ROLE_LABELS } from '@/lib/constants/auth';
import { APP_SHELL_COPY } from '@/lib/constants/navigation';
import {
  BILLING_PLAN_LABELS,
  BILLING_PLANS,
} from '@/lib/billing/billing-plans';

const mockSignOut =
  jest.fn<(options?: { redirectTo: string }) => Promise<void>>();

jest.mock('next-auth/react', () => ({
  signOut: mockSignOut,
}));

describe('AppUserMenuClient', () => {
  beforeEach(() => {
    mockSignOut.mockReset();
  });

  it('shows the owner role label and support link for owner users', async () => {
    const { AppUserMenuClient } = await import('./app-user-menu-client');

    render(
      <AppUserMenuClient
        billingPlan={BILLING_PLANS.pro}
        isAdmin
        role={USER_ROLES.owner}
        userEmail="owner@example.com"
        userName="Owner"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.openUserMenu }),
    );

    expect(
      screen.getByText(USER_ROLE_LABELS[USER_ROLES.owner]),
    ).toBeInTheDocument();
    expect(
      screen.getByText(BILLING_PLAN_LABELS[BILLING_PLANS.pro]),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(USER_ROLE_LABELS[USER_ROLES.admin]),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Support' })).toHaveAttribute(
      'href',
      '/support',
    );
    expect(
      screen.getByRole('menuitem', { name: APP_SHELL_COPY.subscription }),
    ).toHaveAttribute('href', '/settings/billing');
  });

  it('starts the sign-out flow from the dropdown', async () => {
    const { AppUserMenuClient } = await import('./app-user-menu-client');

    render(
      <AppUserMenuClient
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        role={USER_ROLES.user}
        userEmail="owner@example.com"
        userName={null}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.openUserMenu }),
    );
    fireEvent.click(
      screen.getByRole('menuitem', { name: APP_SHELL_COPY.signOut }),
    );

    expect(mockSignOut).toHaveBeenCalledWith({ redirectTo: '/' });
  });
});
