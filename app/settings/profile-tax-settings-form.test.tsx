import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import type { ProfileTaxSettingsForm as ProfileTaxSettingsFormComponent } from './profile-tax-settings-form';

jest.mock('./actions', () => ({
  updateProfileTaxSettingsAction: jest.fn(),
}));

let ProfileTaxSettingsForm: typeof ProfileTaxSettingsFormComponent;

describe('ProfileTaxSettingsForm', () => {
  beforeAll(async () => {
    ({ ProfileTaxSettingsForm } = await import('./profile-tax-settings-form'));
  });

  it('renders tax profile fields including yearly capital loss carryforwards', () => {
    render(
      <ProfileTaxSettingsForm
        taxCapitalLossCarryforwardAmount="1234.50"
        taxCapitalLossCarryforwards={[
          { amount: '300.00', notes: null, taxYear: 2024 },
          { amount: '934.50', notes: null, taxYear: 2025 },
        ]}
        taxCapitalLossCarryforwardTaxYear={2025}
        taxHouseholdStatus="SINGLE"
        taxMarginalIncomeRate="RATE_30"
      />,
    );

    expect(screen.getByText('Foyer fiscal')).toBeVisible();
    expect(screen.getByText('Taux marginal d’imposition')).toBeVisible();
    expect(
      screen.getByText(/pertes déjà déclarées sur vos ventes de titres/i),
    ).toBeVisible();
    expect(screen.getAllByLabelText('Montant')).toHaveLength(2);
    expect(screen.getAllByLabelText('Montant')[0]).toHaveValue(300);
    expect(screen.getAllByLabelText('Année')[1]).toHaveValue(2025);
    expect(screen.getAllByRole('spinbutton', { name: 'Montant' })).toHaveLength(
      2,
    );
    expect(screen.getAllByRole('spinbutton', { name: 'Année' })).toHaveLength(
      2,
    );
    expect(
      screen.getByRole('button', { name: 'Ajouter une année' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toHaveClass(
      'bg-[var(--app-action-primary-surface)]',
    );
  });

  it('adds an editable capital loss carryforward row', () => {
    render(
      <ProfileTaxSettingsForm
        taxCapitalLossCarryforwardAmount={null}
        taxCapitalLossCarryforwards={[]}
        taxCapitalLossCarryforwardTaxYear={null}
        taxHouseholdStatus={null}
        taxMarginalIncomeRate={null}
      />,
    );

    expect(
      screen.queryByRole('button', {
        name: 'Supprimer cette année de moins-value reportable',
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une année' }));

    expect(screen.getAllByLabelText('Montant')).toHaveLength(2);
    expect(screen.getAllByLabelText('Année')).toHaveLength(2);
    expect(
      screen.getAllByRole('button', {
        name: 'Supprimer cette année de moins-value reportable',
      }),
    ).toHaveLength(2);

    const deleteButtons = screen.getAllByRole('button', {
      name: 'Supprimer cette année de moins-value reportable',
    });

    fireEvent.click(deleteButtons[0]!);

    expect(screen.getAllByLabelText('Montant')).toHaveLength(1);
    expect(
      screen.queryByRole('button', {
        name: 'Supprimer cette année de moins-value reportable',
      }),
    ).not.toBeInTheDocument();
  });
});
