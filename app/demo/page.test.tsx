import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import DemoPage, { metadata } from './page';

jest.mock('@/components/auth/sign-in-link-button', () => ({
  SignInLinkButton: ({
    className,
    label = 'Connexion',
  }: {
    className?: string;
    label?: string;
  }) => (
    <a className={className} href="/login">
      {label}
    </a>
  ),
}));

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <nav>Patriviz</nav>,
}));

jest.mock('@/app/dashboard/_components/dashboard-kpi-section', () => ({
  DashboardKpiSectionView: () => <section>KPI démo</section>,
}));

jest.mock('@/app/dashboard/_components/dashboard-activity-section', () => ({
  DashboardActivitySectionView: () => <section>Activité démo</section>,
}));

jest.mock(
  '@/app/dashboard/_components/dashboard-deferred-sections-client',
  () => ({
    DashboardDeferredSectionsClient: () => <section>Graphiques démo</section>,
  }),
);

jest.mock('@/app/dashboard/_components/dashboard-allocation-section', () => ({
  DashboardAllocationSectionView: () => <section>Allocation démo</section>,
}));

describe('DemoPage', () => {
  it('declares public demo metadata', () => {
    expect(metadata.title).toBe('Démo tableau de bord patrimoine');
    expect(metadata.alternates?.canonical).toBe('/demo');
  });

  it('renders a read-only public demo with a signup CTA', () => {
    render(<DemoPage />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Explorez Patriviz avec un portefeuille réaliste.',
      }),
    ).toBeVisible();
    expect(screen.getByText('Démo avec données fictives')).toBeVisible();
    expect(screen.getByText('Aucune donnée réelle')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Créer mon espace' }),
    ).toHaveAttribute('href', '/login');
    expect(
      screen.getByRole('link', { name: "Retour à l'accueil" }),
    ).toHaveAttribute('href', '/');
    expect(screen.getByText('KPI démo')).toBeVisible();
    expect(screen.getByText('Activité démo')).toBeVisible();
    expect(screen.getByText('Graphiques démo')).toBeVisible();
    expect(screen.getByText('Allocation démo')).toBeVisible();
  });
});
