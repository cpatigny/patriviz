import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { BILLING_QUOTA_ERROR_MESSAGES } from '@/lib/billing/billing-quota-messages';

import { AddPortfolioValuationForm } from './add-portfolio-valuation-form';
import { getTodayDateInputValue } from './portfolio-date-field';
import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';

const initialValues = {
  accountId: 'account-1',
  valuedAt: '2026-05-15',
};

const seededPositions = [
  {
    assetType: 'ETF' as const,
    createdAt: new Date('2026-04-10T10:00:00.000Z'),
    id: 'position-1',
    hasHoldingHistory: true,
    hasLinkedHistory: true,
    holdingMetric: 'QUANTITY' as const,
    holdingValue: '10.00000000',
    isin: 'LU1681043599',
    label: 'Amundi MSCI World ETF',
    symbol: 'CW8',
    updatedAt: new Date('2026-04-10T10:00:00.000Z'),
  },
  {
    assetType: 'STOCK' as const,
    createdAt: new Date('2026-04-10T10:00:00.000Z'),
    id: 'position-2',
    hasHoldingHistory: true,
    hasLinkedHistory: true,
    holdingMetric: 'QUANTITY' as const,
    holdingValue: '5.00000000',
    isin: null,
    label: 'Air Liquide',
    symbol: 'AI',
    updatedAt: new Date('2026-04-10T10:00:00.000Z'),
  },
];

const noopAction = async (
  state: PortfolioValuationFormState,
): Promise<PortfolioValuationFormState> => state;

function createDeferredActionState() {
  let resolve!: (state: PortfolioValuationFormState) => void;
  const promise = new Promise<PortfolioValuationFormState>((resolver) => {
    resolve = resolver;
  });

  return { promise, resolve };
}

describe('AddPortfolioValuationForm', () => {
  it('renders one valuation input row per position', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        positions={seededPositions}
      />,
    );

    expect(screen.getByText('Amundi MSCI World ETF')).toBeVisible();
    expect(screen.getByText('Air Liquide')).toBeVisible();
    expect(screen.getByText('Valeurs à renseigner')).toBeVisible();
    expect(screen.getByText('Impact de la valorisation')).toBeVisible();
    expect(
      screen.getByText(
        /ne modifie pas vos opérations, vos liquidités ni votre prix de revient/i,
      ),
    ).toBeVisible();
    expect(
      screen.queryByText(/Saisissez les valeurs connues/),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole('spinbutton')).toHaveLength(2);
  });

  it('shows a reference only for positions with an earlier value and updates it with the date', async () => {
    const loadPreviousValuations = async (
      _accountId: string,
      valuedAt: string,
    ) =>
      valuedAt === initialValues.valuedAt
        ? [
            {
              portfolioPositionId: 'position-1',
              valuedAt: new Date('2026-04-30'),
              value: '1024.60',
            },
          ]
        : [];
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        loadPreviousValuations={loadPreviousValuations}
        positions={seededPositions}
      />,
    );

    const reference = await screen.findByRole('button', {
      name: /Avant.*1\s024,60\s€.*30\/04\/2026/,
    });
    const valuedPosition = screen.getByRole('spinbutton', { name: /Amundi/ });
    expect(valuedPosition).toHaveValue(null);
    expect(valuedPosition).toHaveAccessibleDescription(/Avant.*1\s024,60\s€/);
    expect(
      screen.getByRole('spinbutton', { name: /Air Liquide/ }),
    ).not.toHaveAttribute('aria-describedby');
    expect(screen.getAllByRole('button', { name: /Avant/ })).toHaveLength(1);

    fireEvent.click(reference);
    expect(await screen.findByText('Valorisation du 30/04/2026')).toBeVisible();
    fireEvent.click(reference);

    const dateInput = screen.getByRole('textbox', {
      name: 'Date de valorisation (requis)',
    });
    fireEvent.change(dateInput, { target: { value: '20/04/2026' } });
    fireEvent.blur(dateInput);
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /Avant/ }),
      ).not.toBeInTheDocument();
    });
  });

  it('explains support valuation impact without cash wording', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="LIFE_INSURANCE"
        initialValues={initialValues}
        positions={[
          {
            ...seededPositions[0]!,
            assetType: 'EURO_FUND',
            holdingMetric: 'AMOUNT',
            holdingValue: '1000.00',
            label: 'Fonds euros Suravenir',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getByText(/ne modifie pas vos opérations ni le montant investi/i),
    ).toBeVisible();
    expect(
      screen.queryByText(/ne modifie pas vos opérations, vos liquidités/i),
    ).not.toBeInTheDocument();
  });

  it('explains balance valuation impact for bank savings accounts', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="LIVRET_A"
        initialValues={initialValues}
        positions={[
          {
            ...seededPositions[0]!,
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '500.00',
            label: 'Solde Livret A',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getByText(/Ce solde relevé met à jour la valeur affichée/i),
    ).toBeVisible();
    expect(
      screen.getByText(/ne crée aucun versement, retrait ni intérêt/i),
    ).toBeVisible();
    expect(screen.getAllByText(/Solde relevé/i).length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        'Saisissez le montant affiché par votre banque à cette date.',
      ),
    ).toBeVisible();
    expect(
      screen.queryByText(/Le solde espèces du compte est déjà déduit/i),
    ).not.toBeInTheDocument();
  });

  it('uses account value wording for term deposit valuation fields', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="TERM_DEPOSIT"
        initialValues={initialValues}
        positions={[
          {
            ...seededPositions[0]!,
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '5000.00',
            label: 'Valeur du compte',
            symbol: null,
          },
        ]}
      />,
    );

    expect(screen.getAllByText('Valeur du compte')).not.toHaveLength(0);
    expect(
      screen.getByText(
        'Saisissez le montant affiché par votre banque à cette date.',
      ),
    ).toBeVisible();
    expect(
      screen.queryByText(/Le solde espèces du compte est déjà déduit/i),
    ).not.toBeInTheDocument();
  });

  it('defaults the valuation date to today when no initial date is provided', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          valuedAt: '',
        }}
        positions={seededPositions}
      />,
    );

    const [year, month, day] = getTodayDateInputValue().split('-').map(Number);
    const expectedLabel = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;

    expect(
      screen.getByRole('textbox', {
        name: 'Date de valorisation (requis)',
      }),
    ).toHaveValue(expectedLabel);
  });

  it('prefills valuation values from initial position values', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="LIVRET_A"
        initialValues={{
          ...initialValues,
          valuesByPositionId: {
            'position-1': '1250.00',
          },
        }}
        positions={[
          {
            ...seededPositions[0]!,
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '1250.00',
            label: 'Solde Livret A',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('spinbutton', {
        name: 'Solde relevé pour Solde Livret A',
      }),
    ).toHaveValue(1250);
  });

  it('shows an inline error when the valuation date is before account opening', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="PEA"
        accountOpenedAt="2026-06-01"
        initialValues={initialValues}
        positions={seededPositions}
      />,
    );

    expect(
      screen.getByText(
        'La date ne peut pas être antérieure à l’ouverture du compte.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter les valorisations' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('textbox', { name: 'Date de valorisation (requis)' }),
    ).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows an inline error when the valuation date is in the future', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="PEA"
        initialValues={{
          ...initialValues,
          valuedAt: '9999-12-31',
        }}
        positions={seededPositions}
      />,
    );

    expect(
      screen.getByText('La date ne peut pas être dans le futur.'),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Ajouter les valorisations' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('textbox', { name: 'Date de valorisation (requis)' }),
    ).toHaveAttribute('aria-invalid', 'true');
  });

  it('hides positions without current holding until requested', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        positions={[
          seededPositions[0]!,
          {
            ...seededPositions[1]!,
            holdingValue: '0.00000000',
          },
        ]}
      />,
    );

    expect(screen.getByText('Amundi MSCI World ETF')).toBeVisible();
    expect(screen.queryByText('Air Liquide')).not.toBeInTheDocument();
    expect(screen.getByText('Supports vendus ou soldés')).toBeVisible();

    fireEvent.click(screen.getByText('Inclure les supports vendus ou soldés'));

    expect(screen.getByText('Air Liquide')).toBeVisible();
    expect(
      screen.getByText(/Vendue ou soldée d'après les opérations/),
    ).toBeVisible();
  });

  it('keeps zero holdings visible while the account is onboarding', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        isAccountOnboarding
        positions={[
          seededPositions[0]!,
          {
            ...seededPositions[1]!,
            hasHoldingHistory: false,
            hasLinkedHistory: false,
            holdingValue: '0.00000000',
          },
        ]}
      />,
    );

    expect(screen.getByText('Amundi MSCI World ETF')).toBeVisible();
    expect(screen.getByText('Air Liquide')).toBeVisible();
    expect(
      screen.queryByText('Supports vendus ou soldés'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Vendue ou soldée d'après les opérations/),
    ).not.toBeInTheDocument();
  });

  it('still hides sold positions while the account is onboarding', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        isAccountOnboarding
        positions={[
          seededPositions[0]!,
          {
            ...seededPositions[1]!,
            holdingValue: '0.00000000',
          },
        ]}
      />,
    );

    expect(screen.getByText('Amundi MSCI World ETF')).toBeVisible();
    expect(screen.queryByText('Air Liquide')).not.toBeInTheDocument();
    expect(screen.getByText('Supports vendus ou soldés')).toBeVisible();
  });

  it('keeps valuation-only zero positions visible while history is being completed', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        positions={[
          seededPositions[0]!,
          {
            ...seededPositions[1]!,
            hasHoldingHistory: false,
            hasLinkedHistory: true,
            holdingValue: '0.00000000',
          },
        ]}
      />,
    );

    expect(screen.getByText('Air Liquide')).toBeVisible();
    expect(
      screen.queryByText('Supports vendus ou soldés'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Vendue ou soldée d'après les opérations/),
    ).not.toBeInTheDocument();
  });

  it('explains valuation inputs with type-specific copy', () => {
    render(
      <AddPortfolioValuationForm
        action={noopAction}
        accountKind="PEA"
        initialValues={initialValues}
        positions={[
          seededPositions[0]!,
          {
            ...seededPositions[0]!,
            assetType: 'SCPI',
            holdingValue: '4.00000000',
            id: 'position-scpi',
            isin: null,
            label: 'SCPI Corum Origin',
            symbol: null,
          },
          {
            ...seededPositions[0]!,
            assetType: 'BOND',
            holdingValue: '2.00000000',
            id: 'position-bond',
            isin: 'FR001400ABC1',
            label: 'OAT 2034',
            symbol: null,
          },
          {
            ...seededPositions[0]!,
            assetType: 'CASH',
            holdingMetric: 'AMOUNT',
            holdingValue: '800.00',
            id: 'position-cash',
            isin: null,
            label: 'Poche espèces manuelle',
            symbol: null,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('spinbutton', {
        name: /Valeur totale de la ligne pour Amundi MSCI World ETF/i,
      }),
    ).toHaveAttribute('placeholder', '1024.60');
    expect(
      screen.getByRole('spinbutton', {
        name: /Valeur totale des parts pour SCPI Corum Origin/i,
      }),
    ).toHaveAttribute('placeholder', '5675');
    expect(
      screen.getByRole('spinbutton', {
        name: /Valeur de marché de la ligne pour OAT 2034/i,
      }),
    ).toHaveAttribute('placeholder', '2500');
    expect(
      screen.getByText(/Valeur de marché hors coupon couru/i),
    ).toBeVisible();
    expect(
      screen.getByText(/pas le nominal, le coupon annuel ni le coupon couru/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/prix de retrait/i)).toBeVisible();
    expect(
      screen.getByText('Liquidités déjà suivies par le solde espèces'),
    ).toBeVisible();
    expect(
      screen.getByText(/Le solde espèces du compte est déjà déduit/i),
    ).toBeVisible();
  });
  it('disables valuation fields while the submit action is pending', async () => {
    const deferred = createDeferredActionState();
    const action = async (): Promise<PortfolioValuationFormState> =>
      deferred.promise;

    render(
      <AddPortfolioValuationForm
        action={action}
        accountKind="PEA"
        initialValues={initialValues}
        positions={seededPositions}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter les valorisations' }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('textbox', { name: 'Date de valorisation (requis)' }),
      ).toBeDisabled();
    });
    for (const input of screen.getAllByRole('spinbutton')) {
      expect(input).toBeDisabled();
    }

    deferred.resolve({
      focusField: null,
      message: null,
      status: 'idle',
      valueError: null,
    });
  });

  it('opens upgrade choices for quota errors', async () => {
    const action = async (): Promise<PortfolioValuationFormState> => ({
      focusField: null,
      message: BILLING_QUOTA_ERROR_MESSAGES.valuations,
      status: 'error',
      valueError: null,
    });

    render(
      <AddPortfolioValuationForm
        action={action}
        accountKind="PEA"
        initialValues={initialValues}
        positions={seededPositions}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter les valorisations' }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: /Choisir Essentiel/i }),
      ).toHaveAttribute(
        'href',
        '/checkout/plan?plan=ESSENTIAL&interval=annual',
      );
    });
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO&interval=annual',
    );
    expect(
      screen.queryByText(BILLING_QUOTA_ERROR_MESSAGES.valuations),
    ).not.toBeInTheDocument();
  });
});
