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
      screen.getByText('Imports CSV avec Essentiel ou Pro.'),
    ).toBeVisible();
    expect(screen.getByText('Confirmer la valeur actuelle')).toBeVisible();
    expect(
      screen.queryByText('Compléter les opérations'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Affiner la fiscalité')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Ajouter un compte' }),
    ).toBeVisible();
  });
});

describe('DashboardSetupChecklistSection', () => {
  it('does not require a starting operation to complete dashboard onboarding', async () => {
    const { DashboardSetupChecklistSection } =
      await import('./dashboard-onboarding-section');

    const { container } = render(
      <DashboardSetupChecklistSection
        setupStatus={{
          hasAccount: true,
          hasOperation: false,
          hasPosition: true,
          hasValuation: true,
        }}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('keeps the setup checklist visible until the first valuation exists', async () => {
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
      screen.getByText(/une ligne suivie et une première valeur/u),
    ).toBeVisible();
    expect(screen.queryByText('Opération de départ')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Choisir le compte à compléter' }),
    ).toHaveAttribute('href', '/accounts');
  });

  it('does not show the fiscal reminder once dashboard onboarding is complete', async () => {
    const { DashboardSetupChecklistSection } =
      await import('./dashboard-onboarding-section');

    const { container } = render(
      <DashboardSetupChecklistSection
        setupStatus={{
          hasAccount: true,
          hasOperation: false,
          hasPosition: true,
          hasValuation: true,
        }}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
