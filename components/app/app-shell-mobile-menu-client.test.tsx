import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { USER_ROLES, USER_ROLE_LABELS } from '@/lib/constants/auth';
import {
  APP_NAVIGATION_ITEMS,
  APP_SHELL_COPY,
} from '@/lib/constants/navigation';
import {
  BILLING_PLAN_LABELS,
  BILLING_PLANS,
} from '@/lib/billing/billing-plans';

const mockSignOut =
  jest.fn<(options?: { redirectTo: string }) => Promise<void>>();
const usePathnameMock = jest.fn<() => string | null>();

jest.mock('next-auth/react', () => ({
  signOut: mockSignOut,
}));

jest.mock('next/navigation', () => ({
  usePathname: usePathnameMock,
}));

describe('AppShellMobileMenuClient', () => {
  beforeEach(() => {
    mockSignOut.mockReset();
    usePathnameMock.mockReset();
  });

  it('renders the mobile drawer with admin state and session actions', async () => {
    const { AppShellMobileMenuClient } =
      await import('./app-shell-mobile-menu-client');
    usePathnameMock.mockReturnValue('/admin/users');

    render(
      <AppShellMobileMenuClient
        billingPlan={BILLING_PLANS.pro}
        isAdmin
        items={APP_NAVIGATION_ITEMS}
        role={USER_ROLES.owner}
        userEmail="admin@example.com"
        userName="Admin Owner"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.openMenu }),
    );

    expect(screen.getByText(APP_SHELL_COPY.navigationTitle)).toBeVisible();
    expect(
      screen.getByText(APP_SHELL_COPY.mobileMenuDescription),
    ).toBeVisible();
    expect(screen.getByText('Admin Owner')).toBeVisible();
    expect(screen.getByText('admin@example.com')).toBeVisible();
    expect(
      screen.getByText(BILLING_PLAN_LABELS[BILLING_PLANS.pro]),
    ).toBeVisible();
    expect(screen.getByText(USER_ROLE_LABELS[USER_ROLES.owner])).toBeVisible();
    expect(
      screen.getByRole('link', { name: APP_NAVIGATION_ITEMS[2].label }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: APP_SHELL_COPY.subscription }),
    ).toHaveAttribute('href', '/settings/billing');
    expect(
      screen.getByRole('link', { name: APP_SHELL_COPY.settings }),
    ).toHaveAttribute('href', '/settings');
    expect(
      screen.getByRole('button', { name: APP_SHELL_COPY.signOut }),
    ).toBeVisible();
  });

  it('closes the drawer after selecting a navigation item', async () => {
    const { AppShellMobileMenuClient } =
      await import('./app-shell-mobile-menu-client');
    usePathnameMock.mockReturnValue('/dashboard');

    render(
      <AppShellMobileMenuClient
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        role={USER_ROLES.user}
        userEmail="owner@example.com"
        userName="Owner"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.openMenu }),
    );
    const dialog = screen.getByRole('dialog');

    fireEvent.click(
      within(dialog).getByRole('link', { name: APP_NAVIGATION_ITEMS[0].label }),
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes the drawer after selecting the subscription link', async () => {
    const { AppShellMobileMenuClient } =
      await import('./app-shell-mobile-menu-client');
    usePathnameMock.mockReturnValue('/dashboard');

    render(
      <AppShellMobileMenuClient
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        role={USER_ROLES.user}
        userEmail="owner@example.com"
        userName="Owner"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.openMenu }),
    );
    const dialog = screen.getByRole('dialog');

    fireEvent.click(
      within(dialog).getByRole('link', {
        name: APP_SHELL_COPY.subscription,
      }),
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('starts the sign-out flow from the drawer', async () => {
    const { AppShellMobileMenuClient } =
      await import('./app-shell-mobile-menu-client');
    usePathnameMock.mockReturnValue('/dashboard');

    render(
      <AppShellMobileMenuClient
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        role={USER_ROLES.user}
        userEmail="owner@example.com"
        userName={null}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.openMenu }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.signOut }),
    );

    expect(mockSignOut).toHaveBeenCalledWith({ redirectTo: '/' });
  });
});
