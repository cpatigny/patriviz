import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

import { ADMIN_BILLING_OPERATION_REASON_USER_MESSAGES } from '@/lib/constants/admin-billing';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <header>En-tête public</header>,
}));

jest.mock('@/components/errors/status-screen', () => ({
  StatusScreen: ({
    actions,
    description,
    header,
    title,
  }: {
    actions?: React.ReactNode;
    description: string;
    header: React.ReactNode;
    title: string;
  }) => (
    <main>
      {header}
      <h1>{title}</h1>
      <p>{description}</p>
      {actions}
    </main>
  ),
}));

describe('AuthErrorPage', () => {
  it('offers login retry and support after an OAuth failure', async () => {
    const { default: AuthErrorPage } = await import('./page');
    render(
      await AuthErrorPage({
        searchParams: Promise.resolve({ error: 'OAuthCallbackError' }),
      }),
    );
    expect(
      screen.getByRole('link', { name: 'Réessayer avec Google' }),
    ).toHaveAttribute('href', '/login');
    expect(
      screen.getByRole('link', { name: 'Contacter le support' }),
    ).toHaveAttribute('href', '/support');
  });

  it('shows the public ban reason when one is provided', async () => {
    const { default: AuthErrorPage } = await import('./page');

    render(
      await AuthErrorPage({
        searchParams: Promise.resolve({
          error: 'AccountBanned',
          reason: 'SECURITY_RISK',
        }),
      }),
    );

    expect(screen.getByRole('heading')).toHaveTextContent('Compte suspendu');
    expect(
      screen.getByText(
        ADMIN_BILLING_OPERATION_REASON_USER_MESSAGES.SECURITY_RISK,
      ),
    ).toBeVisible();
  });

  it('ignores unknown ban reasons', async () => {
    const { default: AuthErrorPage } = await import('./page');

    render(
      await AuthErrorPage({
        searchParams: Promise.resolve({
          error: 'AccountBanned',
          reason: 'UNTRUSTED',
        }),
      }),
    );

    expect(
      screen.queryByText(
        ADMIN_BILLING_OPERATION_REASON_USER_MESSAGES.SECURITY_RISK,
      ),
    ).not.toBeInTheDocument();
  });
});
