import { describe, expect, it } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
} from '@/lib/types/portfolio';
import { getDuplicateElementIds } from '@/tests/support/dom';

import {
  AddPortfolioPositionForm,
  type PortfolioPositionFormValues,
} from './add-portfolio-position-form';
import { type PortfolioPositionFormState } from '../_actions/actions';

jest.mock('../_actions/actions', () => ({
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
  it('focuses the position name field when the form mounts', async () => {
    render(
      <AddPortfolioPositionForm
        action={noopAction}
        initialValues={initialValues}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('textbox', { name: /Nom du support/i }),
      ).toHaveFocus();
    });
  });

  it.each<
    [
      accountKind: PortfolioAccountKind,
      defaultAssetType: PortfolioPositionAssetType,
      defaultAssetTypeLabel: string,
    ]
  >([
    [PORTFOLIO_ACCOUNT_KINDS.pea, PORTFOLIO_POSITION_ASSET_TYPES.etf, 'ETF'],
    [
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
      'Fonds euros',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.brokerage,
      PORTFOLIO_POSITION_ASSET_TYPES.stock,
      'Action',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.crypto,
      PORTFOLIO_POSITION_ASSET_TYPES.crypto,
      'Crypto',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.per,
      PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
      'Fonds euros',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.pee,
      PORTFOLIO_POSITION_ASSET_TYPES.fund,
      'FCPE / fonds d’épargne salariale',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.perco,
      PORTFOLIO_POSITION_ASSET_TYPES.fund,
      'FCPE / fonds d’épargne salariale',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.livretA,
      PORTFOLIO_POSITION_ASSET_TYPES.cash,
      'Liquidités',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.ldds,
      PORTFOLIO_POSITION_ASSET_TYPES.cash,
      'Liquidités',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.lep,
      PORTFOLIO_POSITION_ASSET_TYPES.cash,
      'Liquidités',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.pel,
      PORTFOLIO_POSITION_ASSET_TYPES.cash,
      'Liquidités',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.cel,
      PORTFOLIO_POSITION_ASSET_TYPES.cash,
      'Liquidités',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.termDeposit,
      PORTFOLIO_POSITION_ASSET_TYPES.cash,
      'Liquidités',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther,
      PORTFOLIO_POSITION_ASSET_TYPES.cash,
      'Liquidités',
    ],
  ])(
    'renders the %s default position type from the account capability matrix',
    (accountKind, defaultAssetType, defaultAssetTypeLabel) => {
      const { container } = render(
        <AddPortfolioPositionForm
          action={noopAction}
          initialValues={{
            ...initialValues,
            accountKind,
            assetType: defaultAssetType,
          }}
        />,
      );

      if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
        expect(
          screen.queryByRole('combobox', { name: 'Type d’actif' }),
        ).not.toBeInTheDocument();
        expect(container.querySelector('input[name="assetType"]')).toHaveValue(
          defaultAssetType,
        );
        return;
      }

      expect(
        screen.getByRole('combobox', {
          name: 'Type de support',
        }),
      ).toHaveTextContent(defaultAssetTypeLabel);
    },
  );

  it('groups the position form into clear sections without empty specificity copy', () => {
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
    expect(
      screen.queryByRole('heading', { name: 'Spécificités' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Aucun champ complémentaire/i),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Les actions et ETF sont suivis en quantité entière avec un prix unitaire pour les opérations.',
      ),
    ).toBeVisible();
  });

  it('keeps field ids unique when several position forms are mounted', () => {
    const { container } = render(
      <>
        <AddPortfolioPositionForm
          action={noopAction}
          initialValues={{
            ...initialValues,
            positionId: 'position-1',
          }}
        />
        <AddPortfolioPositionForm
          action={noopAction}
          initialValues={{
            ...initialValues,
            positionId: 'position-2',
          }}
        />
      </>,
    );

    expect(getDuplicateElementIds(container)).toEqual([]);
  });

  it.each<
    [
      accountKind: PortfolioAccountKind,
      assetType: PortfolioPositionAssetType,
      fieldLabel: string,
      placeholder: string,
    ]
  >([
    [
      PORTFOLIO_ACCOUNT_KINDS.pea,
      PORTFOLIO_POSITION_ASSET_TYPES.etf,
      'Nom du support',
      'Amundi MSCI World',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.crypto,
      PORTFOLIO_POSITION_ASSET_TYPES.crypto,
      'Nom de l’actif',
      'Bitcoin',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
      'Nom du support',
      'Fonds euros Suravenir',
    ],
    [
      PORTFOLIO_ACCOUNT_KINDS.pee,
      PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
      'Nom du support',
      'FCPE monétaire',
    ],
  ])(
    'uses an account-specific label placeholder for %s',
    (accountKind, assetType, fieldLabel, placeholder) => {
      render(
        <AddPortfolioPositionForm
          action={noopAction}
          initialValues={{
            ...initialValues,
            accountKind,
            assetType,
          }}
        />,
      );

      expect(
        screen.getByRole('textbox', { name: new RegExp(fieldLabel) }),
      ).toHaveAttribute('placeholder', placeholder);
    },
  );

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

    expect(screen.getByRole('heading', { name: 'Spécificités' })).toBeVisible();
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

  it('keeps SCPI prices optional inside amount-based envelopes', () => {
    render(
      <AddPortfolioPositionForm
        action={noopAction}
        initialValues={{
          ...initialValues,
          accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
          assetType: 'SCPI',
          label: 'SCPI en UC',
        }}
      />,
    );

    expect(
      screen.getByText(
        'Une SCPI en enveloppe est suivie en montant comme les autres supports. Les prix de part restent optionnels si votre relevé ne les détaille pas.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('spinbutton', { name: /Prix de souscription/i }),
    ).not.toBeRequired();
    expect(
      screen.getByRole('spinbutton', { name: /Prix de retrait/i }),
    ).not.toBeRequired();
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

  it('keeps fund provider and share class optional', () => {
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
    ).not.toBeRequired();
    expect(
      screen.getByRole('textbox', { name: /Classe \/ support/i }),
    ).not.toBeRequired();
    expect(
      screen.getByText(
        /seulement si ces informations apparaissent dans vos relevés/i,
      ),
    ).toBeVisible();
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
      screen.queryByRole('combobox', { name: 'Type d’actif' }),
    ).not.toBeInTheDocument();
    expect(document.querySelector('input[name="assetType"]')).toHaveValue(
      PORTFOLIO_POSITION_ASSET_TYPES.crypto,
    );
    expect(screen.queryByText('ETF')).not.toBeInTheDocument();
  });
});
