import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

jest.mock('@/app/accounts/add-portfolio-account-dialog', () => ({
  AddPortfolioAccountDialog: () => <button>Ajouter un compte</button>,
}));

describe('DashboardOnboardingSection', () => {
  it('presents manual setup and CSV import as starter paths', async () => {
    const { DashboardOnboardingSection } =
      await import('./dashboard-onboarding-section');

    render(<DashboardOnboardingSection />);

    expect(screen.getByText('Saisie manuelle')).toBeVisible();
    expect(screen.getByText('Import CSV')).toBeVisible();
    expect(screen.getByText(/modèles CSV Patriviz/u)).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter un compte' }),
    ).toBeVisible();
  });
});

describe('DashboardSetupChecklistSection', () => {
  it('clarifies that one current valuation is enough to start', async () => {
    const { DashboardSetupChecklistSection } =
      await import('./dashboard-onboarding-section');

    render(
      <DashboardSetupChecklistSection
        setupStatus={{
          hasAccount: true,
          hasPosition: true,
          hasValuation: false,
        }}
      />,
    );

    expect(
      screen.getByText(/Une seule valorisation actuelle suffit/u),
    ).toBeVisible();
  });
});
