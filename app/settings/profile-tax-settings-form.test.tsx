import { beforeAll, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import type { ProfileTaxSettingsForm as ProfileTaxSettingsFormComponent } from './profile-tax-settings-form';

jest.mock('./actions', () => ({
  updateProfileTaxSettingsAction: jest.fn(),
}));

let ProfileTaxSettingsForm: typeof ProfileTaxSettingsFormComponent;

describe('ProfileTaxSettingsForm', () => {
  beforeAll(async () => {
    ({ ProfileTaxSettingsForm } = await import('./profile-tax-settings-form'));
  });

  it('renders tax profile fields including external capital loss carryforwards', () => {
    render(
      <ProfileTaxSettingsForm
        taxCapitalLossCarryforwardAmount="1234.50"
        taxCapitalLossCarryforwardTaxYear={2025}
        taxHouseholdStatus="SINGLE"
        taxMarginalIncomeRate="RATE_30"
      />,
    );

    expect(screen.getByText('Foyer fiscal')).toBeVisible();
    expect(screen.getByText('Taux marginal d’imposition')).toBeVisible();
    expect(
      screen.getByLabelText('Moins-values mobilières reportables'),
    ).toHaveValue('1234.50');
    expect(screen.getByLabelText('Année de la moins-value')).toHaveValue(
      '2025',
    );
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toHaveClass(
      'bg-white',
    );
  });
});
