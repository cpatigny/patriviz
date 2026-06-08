import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import type React from 'react';

const requireAuthenticatedAdminAppUserMock = jest.fn<() => Promise<unknown>>();
const runReadinessCheckMock = jest.fn<() => Promise<unknown>>();

jest.mock('@/components/app/app-page', () => ({
  AppPage: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
}));

jest.mock('@/components/app/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('@/components/admin/admin-page-header', () => ({
  AdminPageHeader: ({
    description,
    title,
  }: {
    description: string;
    title: string;
  }) => (
    <header>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  ),
}));

jest.mock('./portfolio-analytics-rebuild-form', () => ({
  PortfolioAnalyticsRebuildForm: () => (
    <form>Formulaire de reconstruction</form>
  ),
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAuthenticatedAdminAppUserMock,
}));

jest.mock('@/lib/health/health-readiness-runtime', () => ({
  runReadinessCheck: runReadinessCheckMock,
}));

describe('AdminOpsPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'admin@example.com',
      role: 'ADMIN',
    });
    runReadinessCheckMock.mockResolvedValue({
      checks: [
        { name: 'server_env', status: 'ok' },
        { name: 'database', status: 'ok' },
        { name: 'redis', status: 'ok' },
      ],
      status: 'ok',
      timestamp: '2026-05-18T10:30:00.000Z',
    });
  });

  it('renders the readiness state and health endpoint links', async () => {
    const { default: AdminOpsPage } = await import('./page');

    render(await AdminOpsPage());

    expect(
      screen.getByRole('heading', { name: 'Santé opérationnelle' }),
    ).toBeVisible();
    expect(screen.getByText('Patriviz est prêt')).toBeVisible();
    expect(screen.getByText('Variables serveur valides')).toBeVisible();
    expect(screen.getByText('Connexion disponible')).toBeVisible();
    expect(screen.getByText('Cache disponible')).toBeVisible();
    expect(
      screen.queryByText('Reconstruction des agrégats'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('Redis répond au ping de readiness.'),
    ).toBeVisible();

    const links = screen.getAllByRole('link', { name: 'Ouvrir' });
    expect(links[0]).toHaveAttribute('href', '/api/health/live');
    expect(links[1]).toHaveAttribute('href', '/api/health/ready');
    expect(runReadinessCheckMock).toHaveBeenCalledTimes(1);
  });

  it('renders the portfolio analytics rebuild form only for owners', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValueOnce({
      email: 'owner@example.com',
      role: 'OWNER',
    });
    const { default: AdminOpsPage } = await import('./page');

    render(await AdminOpsPage());

    expect(screen.getByText('Reconstruction des agrégats')).toBeVisible();
    expect(screen.getByText('Formulaire de reconstruction')).toBeVisible();
  });
});
