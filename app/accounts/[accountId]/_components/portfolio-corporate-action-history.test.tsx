import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { PortfolioCorporateActionHistory } from './portfolio-corporate-action-history';

jest.mock('../_actions/corporate-action-actions', () => ({
  deletePortfolioCorporateActionAction: jest.fn(async () => ({
    message: null,
    status: 'idle',
  })),
}));

jest.mock('./add-portfolio-corporate-action-dialog', () => ({
  AddPortfolioCorporateActionDialog: () => (
    <button type="button">Modifier</button>
  ),
}));

describe('PortfolioCorporateActionHistory', () => {
  it('shows the ratio and reported quantity provenance', () => {
    render(
      <PortfolioCorporateActionHistory
        accountId="account-1"
        accountKind="PEA"
        readOnly={false}
        actions={[
          {
            createdAt: new Date('2026-02-01T00:00:00.000Z'),
            description: null,
            effectiveAt: new Date('2026-02-01T00:00:00.000Z'),
            externalId: null,
            id: 'action-1',
            intradayOrder: 1,
            kind: 'SPLIT',
            portfolioAccountId: 'account-1',
            portfolioPositionId: 'position-1',
            positionLabel: 'Action Test',
            positionSymbol: 'TEST',
            ratioDenominator: 1,
            ratioNumerator: 2,
            resultingQuantity: '20.00000000',
            resultingQuantitySource: 'REPORTED',
            source: 'MANUAL',
            updatedAt: new Date('2026-02-01T00:00:00.000Z'),
          },
        ]}
      />,
    );

    expect(screen.getByText(/ratio 2\/1/)).toBeVisible();
    expect(screen.getByText('Indiquée sur le relevé')).toBeVisible();
    expect(
      screen.getByRole('button', {
        name: /Supprimer fractionnement Action Test/,
      }),
    ).toBeVisible();
  });

  it('shows reverse-split quantities and calculated provenance without money', () => {
    render(
      <PortfolioCorporateActionHistory
        accountId="account-1"
        accountKind="PEA"
        readOnly
        actions={[
          {
            createdAt: new Date('2026-03-01T00:00:00.000Z'),
            description: null,
            effectiveAt: new Date('2026-03-01T00:00:00.000Z'),
            externalId: null,
            id: 'action-2',
            intradayOrder: 2,
            kind: 'REVERSE_SPLIT',
            portfolioAccountId: 'account-1',
            portfolioPositionId: 'position-1',
            positionLabel: 'Action Test',
            positionSymbol: 'TEST',
            ratioDenominator: 10,
            ratioNumerator: 1,
            resultingQuantity: '1.00000000',
            resultingQuantitySource: 'CALCULATED',
            source: 'MANUAL',
            updatedAt: new Date('2026-03-01T00:00:00.000Z'),
          },
        ]}
      />,
    );

    expect(screen.getByText(/Regroupement · Action Test/)).toBeVisible();
    expect(screen.getByText(/ratio 1\/10/)).toBeVisible();
    expect(screen.getByText(/quantité finale 1$/)).toBeVisible();
    expect(document.body).not.toHaveTextContent('1.00000000');
    expect(screen.getByText('Calculée à partir du ratio')).toBeVisible();
    expect(document.body).not.toHaveTextContent('€');
  });
});
