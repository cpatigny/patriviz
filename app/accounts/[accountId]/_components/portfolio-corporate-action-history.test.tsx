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
});
