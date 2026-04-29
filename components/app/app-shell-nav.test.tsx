import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import {
  APP_NAVIGATION_ITEMS,
  APP_SHELL_COPY,
} from '@/lib/constants/navigation';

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
    usePathnameMock.mockReturnValue('/dashboard/accounts/account-1');

    render(
      <AppShellNav
        isAdmin={false}
        mode="desktop"
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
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
        isAdmin={false}
        mode="desktop"
        items={APP_NAVIGATION_ITEMS.slice(0, 2)}
        signOutButton={<button type="button">{APP_SHELL_COPY.signOut}</button>}
        userEmail="owner@example.com"
        userName="Owner"
      />,
    );

    expect(
      screen.queryByRole('link', { name: APP_NAVIGATION_ITEMS[2].label }),
    ).not.toBeInTheDocument();
  });
});
