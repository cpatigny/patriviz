import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react';

import {
  APP_NAVIGATION_ITEMS,
  APP_SHELL_COPY,
} from '@/lib/constants/navigation';
import { USER_ROLES } from '@/lib/constants/auth';
import { BILLING_PLANS } from '@/lib/billing/billing-plans';

import { AppShellNav } from './app-shell-nav';

const usePathnameMock = jest.fn<() => string | null>();

jest.mock('next/navigation', () => ({
  usePathname: usePathnameMock,
}));

describe('AppShellNav', () => {
  beforeEach(() => {
    usePathnameMock.mockReset();
  });

  it('renders the provided navigation items', () => {
    usePathnameMock.mockReturnValue('/accounts/account-1');

    render(
      <AppShellNav
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        mode="desktop"
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        role={USER_ROLES.user}
        signOutButton={<button type="button">{APP_SHELL_COPY.signOut}</button>}
        userEmail="owner@example.com"
        userName="Owner"
      />,
    );

    expect(
      screen.getByRole('link', { name: APP_NAVIGATION_ITEMS[0].label }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: APP_NAVIGATION_ITEMS[1].label }),
    ).toBeInTheDocument();
  });

  it('renders only the items provided by the shell', () => {
    usePathnameMock.mockReturnValue('/dashboard');

    render(
      <AppShellNav
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        mode="desktop"
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        role={USER_ROLES.user}
        signOutButton={<button type="button">{APP_SHELL_COPY.signOut}</button>}
        userEmail="owner@example.com"
        userName="Owner"
      />,
    );

    expect(
      screen.queryByRole('link', { name: APP_NAVIGATION_ITEMS[2].label }),
    ).not.toBeInTheDocument();
  });

  it('renders desktop navigation even when the current pathname is unavailable', () => {
    usePathnameMock.mockReturnValue(null);

    render(
      <AppShellNav
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        mode="desktop"
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        role={USER_ROLES.user}
        signOutButton={<button type="button">{APP_SHELL_COPY.signOut}</button>}
        userEmail="owner@example.com"
        userName="Owner"
      />,
    );

    expect(
      screen.getByRole('link', { name: APP_NAVIGATION_ITEMS[0].label }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: APP_NAVIGATION_ITEMS[1].label }),
    ).toBeInTheDocument();
  });

  it('renders both desktop and mobile navigation in all mode', () => {
    usePathnameMock.mockReturnValue('/dashboard');

    render(
      <AppShellNav
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        mode="all"
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        role={USER_ROLES.user}
        signOutButton={<button type="button">{APP_SHELL_COPY.signOut}</button>}
        userEmail="owner@example.com"
        userName="Owner"
      />,
    );

    expect(
      screen.getByRole('link', { name: APP_NAVIGATION_ITEMS[0].label }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: APP_SHELL_COPY.openMenu }),
    ).toBeInTheDocument();
  });

  it('renders the mobile drawer with admin state and sign-out content', () => {
    usePathnameMock.mockReturnValue('/admin/users');

    render(
      <AppShellNav
        billingPlan={BILLING_PLANS.free}
        isAdmin
        mode="mobile"
        items={APP_NAVIGATION_ITEMS}
        role={USER_ROLES.owner}
        signOutButton={<button type="button">{APP_SHELL_COPY.signOut}</button>}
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
    expect(screen.getByText('Propriétaire')).toBeVisible();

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

  it('falls back to the generic session label in the mobile drawer', () => {
    usePathnameMock.mockReturnValue('/dashboard');

    render(
      <AppShellNav
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        mode="mobile"
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        role={USER_ROLES.user}
        signOutButton={<button type="button">{APP_SHELL_COPY.signOut}</button>}
        userEmail="owner@example.com"
        userName={null}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.openMenu }),
    );

    expect(screen.getByText('Session active')).toBeVisible();
    expect(screen.queryByText('Administrateur')).not.toBeInTheDocument();
  });

  it('closes the mobile drawer after selecting a navigation item', () => {
    usePathnameMock.mockReturnValue('/dashboard');

    render(
      <AppShellNav
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        mode="mobile"
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        role={USER_ROLES.user}
        signOutButton={<button type="button">{APP_SHELL_COPY.signOut}</button>}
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

  it('closes the mobile drawer after selecting the settings link', () => {
    usePathnameMock.mockReturnValue('/dashboard');

    render(
      <AppShellNav
        billingPlan={BILLING_PLANS.free}
        isAdmin={false}
        mode="mobile"
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        role={USER_ROLES.user}
        signOutButton={<button type="button">{APP_SHELL_COPY.signOut}</button>}
        userEmail="owner@example.com"
        userName="Owner"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: APP_SHELL_COPY.openMenu }),
    );
    const dialog = screen.getByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('link', { name: APP_SHELL_COPY.settings }),
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
