import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';

import {
  getPortfolioTransactionKindDisplayLabel,
  isPortfolioPositionTransactionKindAllowedForAssetType,
} from './portfolio-position-transaction-rules';

describe('portfolio position transaction rules', () => {
  it('labels cash position income as interest', () => {
    expect(
      getPortfolioTransactionKindDisplayLabel(
        PORTFOLIO_TRANSACTION_KINDS.dividend,
        PORTFOLIO_POSITION_ASSET_TYPES.cash,
      ),
    ).toBe('Intérêt');
  });

  it('allows income transactions for cash-like bank savings positions', () => {
    expect(
      isPortfolioPositionTransactionKindAllowedForAssetType(
        PORTFOLIO_POSITION_ASSET_TYPES.cash,
        PORTFOLIO_TRANSACTION_KINDS.dividend,
      ),
    ).toBe(true);
  });
});
