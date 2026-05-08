import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';

import {
  getDefaultPortfolioAccountTradeInputMode,
  getPortfolioAccountAllowedPositionAssetTypes,
  isPortfolioPositionAssetTypeAllowedForAccountKind,
} from './portfolio-position-capabilities';

describe('portfolio position account capabilities', () => {
  it.each([
    PORTFOLIO_ACCOUNT_KINDS.per,
    PORTFOLIO_ACCOUNT_KINDS.pee,
    PORTFOLIO_ACCOUNT_KINDS.perco,
  ])('treats %s as an amount-based savings wrapper', (accountKind) => {
    expect(getDefaultPortfolioAccountTradeInputMode(accountKind)).toBe(
      PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly,
    );
    expect(getPortfolioAccountAllowedPositionAssetTypes(accountKind)).toEqual(
      expect.arrayContaining([
        PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
        PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
        PORTFOLIO_POSITION_ASSET_TYPES.fcp,
        PORTFOLIO_POSITION_ASSET_TYPES.etf,
        PORTFOLIO_POSITION_ASSET_TYPES.scpi,
      ]),
    );
    expect(
      isPortfolioPositionAssetTypeAllowedForAccountKind(
        accountKind,
        PORTFOLIO_POSITION_ASSET_TYPES.crypto,
      ),
    ).toBe(false);
  });
});
