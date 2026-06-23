import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

import { getEditableTransactionAmount } from './edit-portfolio-transaction-form-values';

describe('getEditableTransactionAmount', () => {
  it('shows crypto buy order amount before fees in the edit form', () => {
    expect(
      getEditableTransactionAmount(
        createTransaction({
          amount: '375.94',
          feeAmount: '0.94',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
        }),
      ),
    ).toBe('375.00');
  });

  it('shows crypto sell order amount before fees in the edit form', () => {
    expect(
      getEditableTransactionAmount(
        createTransaction({
          amount: '374.06',
          feeAmount: '0.94',
          kind: PORTFOLIO_TRANSACTION_KINDS.sell,
        }),
      ),
    ).toBe('375.00');
  });

  it('shows security buy order amount before fees in the edit form', () => {
    expect(
      getEditableTransactionAmount(
        createTransaction({
          amount: '95.23',
          assetLabel: 'iShares MSCI World Swap PEA UCITS ETF',
          assetSymbol: null,
          assetType: 'ETF',
          feeAmount: '1.00',
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          quantity: '16.00000000',
          unitPrice: '5.88937500',
        }),
      ),
    ).toBe('94.23');
  });
});

function createTransaction(
  overrides: Partial<PortfolioTransactionSummary>,
): PortfolioTransactionSummary {
  return {
    id: 'transaction-1',
    amount: '0.00',
    assetIsin: null,
    assetLabel: 'Bitcoin',
    assetSymbol: 'BTC',
    assetType: 'CRYPTO',
    createdAt: new Date('2025-12-08T10:00:00.000Z'),
    currency: 'EUR',
    description: null,
    executedAt: new Date('2025-12-08T00:00:00.000Z'),
    feeAmount: null,
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: 'position-1',
    quantity: '0.00469344',
    transactionGroupId: null,
    unitPrice: '79898.75230108',
    updatedAt: new Date('2025-12-08T10:00:00.000Z'),
    ...overrides,
  };
}
