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
    expect(screen.getByText('Compléter les opérations')).toBeVisible();
    expect(screen.queryByText('Affiner la fiscalité')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Ajouter un compte' }),
    ).toBeVisible();
  });
});

describe('DashboardSetupChecklistSection', () => {
  it('clarifies that users can start with valuation and complete operations later', async () => {
    const { DashboardSetupChecklistSection } =
      await import('./dashboard-onboarding-section');

    render(
      <DashboardSetupChecklistSection
        setupStatus={{
          hasAccount: true,
          hasOperation: false,
          hasPosition: true,
          hasValuation: false,
        }}
      />,
    );

    expect(
      screen.getByText(/compléter les achats ou versements ensuite/u),
    ).toBeVisible();
    expect(screen.getByText('Opération de départ')).toBeVisible();
  });

  it('shows fiscal setup as a secondary reminder only after a first valuation', async () => {
    const { DashboardSetupChecklistSection } =
      await import('./dashboard-onboarding-section');

    render(
      <DashboardSetupChecklistSection
        setupStatus={{
          hasAccount: true,
          hasOperation: false,
          hasPosition: true,
          hasValuation: true,
        }}
      />,
    );

    expect(screen.getByText('Ensuite, affinez la fiscalité')).toBeVisible();
    expect(screen.getByText(/améliorer les estimations nettes/u)).toBeVisible();
  });
});
