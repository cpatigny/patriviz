import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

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
  accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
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
        'Une SCPI est suivie en nombre de parts. Les prix de souscription et de retrait sont requis pour contextualiser les valorisations.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('spinbutton', { name: /Prix de souscription/i }),
    ).toBeRequired();
    expect(
      screen.getByRole('spinbutton', { name: /Prix de retrait/i }),
    ).toBeRequired();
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
        "Une obligation est suivie en nombre d'obligations. L'émetteur, le nominal, le coupon et l'échéance sont requis pour identifier le titre.",
      ),
    ).toBeVisible();
    expect(screen.getByRole('textbox', { name: /Émetteur/i })).toBeRequired();
    expect(screen.getByRole('spinbutton', { name: /Nominal/i })).toBeRequired();
    expect(
      screen.getByRole('spinbutton', { name: /Coupon annuel/i }),
    ).toBeRequired();
    expect(screen.getByLabelText(/Échéance/i)).toBeRequired();
  });

  it('marks fund provider as required while keeping share class optional', () => {
    render(
      <AddPortfolioPositionForm
        action={noopAction}
        initialValues={{
          ...initialValues,
          assetType: 'OPCVM',
          label: 'OPCVM flexible',
        }}
      />,
    );

    expect(
      screen.getByRole('textbox', { name: /Société de gestion/i }),
    ).toBeRequired();
    expect(
      screen.getByRole('textbox', { name: /Classe \/ support/i }),
    ).not.toBeRequired();
  });

  it('uses platform wording for crypto custody metadata', () => {
    render(
      <AddPortfolioPositionForm
        action={noopAction}
        initialValues={{
          ...initialValues,
          assetType: 'CRYPTO',
          label: 'Bitcoin',
        }}
      />,
    );

    expect(screen.getByRole('textbox', { name: /Réseau/i })).toBeVisible();
    expect(screen.getByRole('textbox', { name: /Plateforme/i })).toBeVisible();
    expect(
      screen.getByText(
        'Renseignez le réseau et la plateforme ou le wallet si cela aide à distinguer vos lignes.',
      ),
    ).toBeVisible();
  });

  it('only offers crypto positions inside a crypto account', () => {
    render(
      <AddPortfolioPositionForm
        action={noopAction}
        initialValues={{
          ...initialValues,
          accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
          assetType: 'CRYPTO',
          label: 'Bitcoin',
        }}
      />,
    );

    expect(
      screen.getByRole('combobox', { name: 'Type de position' }),
    ).toHaveTextContent('Crypto');
    expect(screen.queryByText('ETF')).not.toBeInTheDocument();
  });
});
