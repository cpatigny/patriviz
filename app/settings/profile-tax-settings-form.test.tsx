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
    expect(screen.getAllByLabelText('Montant')).toHaveLength(2);
    expect(screen.getAllByLabelText('Montant')[0]).toHaveValue('300.00');
    expect(screen.getAllByLabelText('Année')[1]).toHaveValue('2025');
    expect(
      screen.getByRole('button', { name: 'Ajouter une année' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toHaveClass(
      'bg-white',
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

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une année' }));

    expect(screen.getAllByLabelText('Montant')).toHaveLength(2);
    expect(screen.getAllByLabelText('Année')).toHaveLength(2);
  });
});
