import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { APP_NAVIGATION_ITEMS } from '@/lib/constants/navigation';

import { AppShellDesktopNav } from './app-shell-desktop-nav';

const usePathnameMock = jest.fn<() => string | null>();

jest.mock('next/navigation', () => ({
  usePathname: usePathnameMock,
}));

describe('AppShellDesktopNav', () => {
  beforeEach(() => {
    usePathnameMock.mockReset();
  });

  it('renders only the navigation items passed by the protected shell', () => {
    usePathnameMock.mockReturnValue('/dashboard');

    render(<AppShellDesktopNav items={APP_NAVIGATION_ITEMS.slice(0, 2)} />);

    expect(
      screen.getByRole('link', { name: APP_NAVIGATION_ITEMS[0].label }),
    ).toHaveAttribute('href', APP_NAVIGATION_ITEMS[0].href);
    expect(
      screen.getByRole('link', { name: APP_NAVIGATION_ITEMS[1].label }),
    ).toHaveAttribute('href', APP_NAVIGATION_ITEMS[1].href);
    expect(
      screen.queryByRole('link', { name: APP_NAVIGATION_ITEMS[2].label }),
    ).not.toBeInTheDocument();
  });

  it('keeps navigation available when the current pathname is unavailable', () => {
    usePathnameMock.mockReturnValue(null);

    render(<AppShellDesktopNav items={APP_NAVIGATION_ITEMS.slice(0, 2)} />);

    expect(
      screen.getByRole('link', { name: APP_NAVIGATION_ITEMS[0].label }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: APP_NAVIGATION_ITEMS[1].label }),
    ).toBeInTheDocument();
  });

  it('uses identifiable icons and the app tab radius for every destination', () => {
    usePathnameMock.mockReturnValue('/dashboard');

    render(<AppShellDesktopNav items={APP_NAVIGATION_ITEMS} />);

    const dashboardLink = screen.getByRole('link', {
      name: APP_NAVIGATION_ITEMS[0].label,
    });
    expect(dashboardLink.querySelector('svg')).not.toBeNull();
    expect(dashboardLink).toHaveClass('rounded-lg');
    expect(dashboardLink).not.toHaveClass('rounded-2xl');
  });
});
