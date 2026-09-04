import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';

import { BILLING_PLANS } from '@/lib/billing/billing-plans';
import type { AuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { USER_ROLES } from '@/lib/constants/auth';

const mockGetOptionalAuthenticatedAppUser =
  jest.fn<() => Promise<AuthenticatedAppUser | null>>();
const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace };
let mockPathname = '/demo';
const mockFetch = jest.fn<typeof fetch>();

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getOptionalAuthenticatedAppUser: mockGetOptionalAuthenticatedAppUser,
}));

jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => mockRouter,
}));

jest.mock('next-auth/react', () => ({
  signOut: jest.fn(),
}));

describe('PublicHeaderServer', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockGetOptionalAuthenticatedAppUser.mockReset();
    mockGetOptionalAuthenticatedAppUser.mockResolvedValue(null);
    mockPathname = '/demo';
    mockReplace.mockReset();
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: mockFetch,
      writable: true,
    });
  });

  it('renders anonymous HTML without resolving a server session', async () => {
    mockFetch.mockReturnValue(new Promise(() => undefined));
    const { PublicHeaderServer } = await import('./public-header-server');

    render(PublicHeaderServer());

    expect(screen.getByRole('link', { name: /Patriviz/u })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(
      screen.getByRole('link', { name: 'Commencer gratuitement' }),
    ).toHaveAttribute('href', '/login');
    expect(mockGetOptionalAuthenticatedAppUser).not.toHaveBeenCalled();
    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));
  });

  it('upgrades the header after a valid authenticated response', async () => {
    mockFetch.mockResolvedValue(
      createJsonResponse({
        authenticated: true,
        billingPlan: BILLING_PLANS.free,
        email: 'user@example.com',
        isAdmin: false,
        name: 'Clément',
        role: USER_ROLES.user,
      }),
    );
    const { PublicHeaderServer } = await import('./public-header-server');

    render(PublicHeaderServer());

    expect(
      await screen.findByRole('link', { name: 'Tableau de bord' }),
    ).toHaveAttribute('href', '/dashboard');
    expect(screen.getByRole('link', { name: /Patriviz/u })).toHaveAttribute(
      'href',
      '/dashboard',
    );
    expect(screen.queryByRole('link', { name: 'Se connecter' })).toBeNull();
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/public-header-session',
      expect.objectContaining({
        cache: 'no-store',
        credentials: 'same-origin',
      }),
    );
  });

  it('redirects the public entry page only after the endpoint validates a session', async () => {
    mockPathname = '/';
    mockFetch.mockResolvedValue(
      createJsonResponse({
        authenticated: true,
        billingPlan: BILLING_PLANS.pro,
        email: 'owner@example.com',
        isAdmin: true,
        name: 'Owner',
        role: USER_ROLES.owner,
      }),
    );
    const { PublicHeaderServer } = await import('./public-header-server');

    render(PublicHeaderServer({ showLandingLinks: true }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/dashboard'));
  });

  it('keeps the anonymous fallback when the session has expired', async () => {
    mockFetch.mockResolvedValue(createJsonResponse({ authenticated: false }));
    const { PublicHeaderServer } = await import('./public-header-server');

    render(PublicHeaderServer());

    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('link', { name: 'Se connecter' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Tableau de bord' })).toBeNull();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('keeps the anonymous fallback when the endpoint rejects the request', async () => {
    mockFetch.mockResolvedValue(createJsonResponse(null, 429));
    const { PublicHeaderServer } = await import('./public-header-server');

    render(PublicHeaderServer());

    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('link', { name: 'Se connecter' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Tableau de bord' })).toBeNull();
  });

  it('keeps the anonymous fallback after a network error', async () => {
    mockFetch.mockRejectedValue(new TypeError('Failed to fetch'));
    const { PublicHeaderServer } = await import('./public-header-server');

    render(PublicHeaderServer());

    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('link', { name: 'Se connecter' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Tableau de bord' })).toBeNull();
  });

  it('discards malformed or partial identity payloads', async () => {
    mockFetch.mockResolvedValue(
      createJsonResponse({
        authenticated: true,
        email: 'partial@example.com',
      }),
    );
    const { PublicHeaderServer } = await import('./public-header-server');

    render(PublicHeaderServer());

    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('link', { name: 'Se connecter' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Tableau de bord' })).toBeNull();
  });
});

function createJsonResponse(body: unknown, status = 200) {
  return {
    json: async () => body,
    ok: status >= 200 && status < 300,
    status,
  } as Response;
}
