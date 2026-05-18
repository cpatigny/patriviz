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
  it.each([PORTFOLIO_ACCOUNT_KINDS.pea, PORTFOLIO_ACCOUNT_KINDS.peaPme])(
    'treats %s as a security investment wrapper',
    (accountKind) => {
      expect(getDefaultPortfolioAccountTradeInputMode(accountKind)).toBe(
        PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity,
      );
      expect(getPortfolioAccountAllowedPositionAssetTypes(accountKind)).toEqual(
        expect.arrayContaining([
          PORTFOLIO_POSITION_ASSET_TYPES.etf,
          PORTFOLIO_POSITION_ASSET_TYPES.stock,
          PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
          PORTFOLIO_POSITION_ASSET_TYPES.fund,
        ]),
      );
      expect(
        isPortfolioPositionAssetTypeAllowedForAccountKind(
          accountKind,
          PORTFOLIO_POSITION_ASSET_TYPES.crypto,
        ),
      ).toBe(false);
    },
  );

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

  it.each([
    PORTFOLIO_ACCOUNT_KINDS.livretA,
    PORTFOLIO_ACCOUNT_KINDS.ldds,
    PORTFOLIO_ACCOUNT_KINDS.lep,
    PORTFOLIO_ACCOUNT_KINDS.pel,
    PORTFOLIO_ACCOUNT_KINDS.cel,
    PORTFOLIO_ACCOUNT_KINDS.termDeposit,
    PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther,
  ])('treats %s as a bank savings account', (accountKind) => {
    expect(getDefaultPortfolioAccountTradeInputMode(accountKind)).toBe(
      PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly,
    );
    expect(getPortfolioAccountAllowedPositionAssetTypes(accountKind)).toEqual([
      PORTFOLIO_POSITION_ASSET_TYPES.cash,
      PORTFOLIO_POSITION_ASSET_TYPES.other,
    ]);
    expect(
      isPortfolioPositionAssetTypeAllowedForAccountKind(
        accountKind,
        PORTFOLIO_POSITION_ASSET_TYPES.etf,
      ),
    ).toBe(false);
  });
});
