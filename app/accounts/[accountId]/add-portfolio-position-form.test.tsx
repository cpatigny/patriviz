import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import {
  AddPortfolioPositionForm,
  type PortfolioPositionFormValues,
} from './add-portfolio-position-form';
import { type PortfolioPositionFormState } from './actions';

jest.mock('./actions', () => ({
  createPortfolioPositionAction: jest.fn(),
}));

const initialValues: PortfolioPositionFormValues = {
  accountId: 'account-1',
  assetType: 'ETF',
  bondCouponRate: '',
  bondIssuer: '',
  bondMaturityDate: '',
  bondNominalValue: '',
  cryptoCustody: '',
  cryptoNetwork: '',
  fundProvider: '',
  fundShareClass: '',
  isin: '',
  label: '',
  scpiSharePrice: '',
  scpiWithdrawalPrice: '',
  symbol: '',
};

const noopAction = async (
  state: PortfolioPositionFormState,
): Promise<PortfolioPositionFormState> => state;

describe('AddPortfolioPositionForm', () => {
  it('groups the position form into clear sections', () => {
    render(
      <AddPortfolioPositionForm
        action={noopAction}
        initialValues={initialValues}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Identification' }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Suivi' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Spécificités' })).toBeVisible();
    expect(
      screen.getByText(
        'Les actions et ETF sont suivis en quantité entière avec un prix unitaire pour les opérations.',
      ),
    ).toBeVisible();
  });

  it('explains SCPI-specific fields', () => {
    render(
      <AddPortfolioPositionForm
        action={noopAction}
        initialValues={{
          ...initialValues,
          assetType: 'SCPI',
          label: 'SCPI Corum Origin',
        }}
      />,
    );

    expect(
      screen.getByText(
        'Une SCPI est suivie en nombre de parts. Les prix de souscription et de retrait servent à contextualiser les valorisations.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('spinbutton', { name: /Prix de souscription/i }),
    ).toBeVisible();
    expect(
      screen.getByRole('spinbutton', { name: /Prix de retrait/i }),
    ).toBeVisible();
  });

  it('explains bond-specific fields', () => {
    render(
      <AddPortfolioPositionForm
        action={noopAction}
        initialValues={{
          ...initialValues,
          assetType: 'BOND',
          label: 'OAT 2034',
        }}
      />,
    );

    expect(
      screen.getByText(
        "Une obligation est suivie en nombre d'obligations. Le nominal, le coupon et l'échéance décrivent le titre mais ne remplacent pas sa valeur de marché.",
      ),
    ).toBeVisible();
    expect(screen.getByRole('textbox', { name: /Émetteur/i })).toBeVisible();
    expect(screen.getByRole('spinbutton', { name: /Nominal/i })).toBeVisible();
    expect(
      screen.getByRole('spinbutton', { name: /Coupon annuel/i }),
    ).toBeVisible();
    expect(screen.getByLabelText(/Échéance/i)).toBeVisible();
  });
});
