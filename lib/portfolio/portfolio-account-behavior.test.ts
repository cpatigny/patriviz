import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_CATEGORIES,
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
} from '@/lib/constants/portfolio';

import {
  canCreateManualPortfolioPosition,
  getPortfolioAccountBehavior,
  getPortfolioAccountCategory,
  getPortfolioAccountTradeInputMode,
  isSingleBalancePortfolioAccountKind,
  requiresOpeningPositionValuationAmount,
} from './portfolio-account-behavior';

describe('portfolio account behavior policy', () => {
  it('treats bank savings accounts as single-balance accounts', () => {
    expect(
      isSingleBalancePortfolioAccountKind(PORTFOLIO_ACCOUNT_KINDS.livretA),
    ).toBe(true);
    expect(
      isSingleBalancePortfolioAccountKind(PORTFOLIO_ACCOUNT_KINDS.ldds),
    ).toBe(true);
    expect(
      isSingleBalancePortfolioAccountKind(PORTFOLIO_ACCOUNT_KINDS.termDeposit),
    ).toBe(true);
  });

  it('keeps investment and employee-savings accounts multi-position', () => {
    expect(
      isSingleBalancePortfolioAccountKind(PORTFOLIO_ACCOUNT_KINDS.pea),
    ).toBe(false);
    expect(
      isSingleBalancePortfolioAccountKind(PORTFOLIO_ACCOUNT_KINDS.peaPme),
    ).toBe(false);
    expect(
      isSingleBalancePortfolioAccountKind(PORTFOLIO_ACCOUNT_KINDS.pee),
    ).toBe(false);
  });

  it('blocks manual position creation for single-balance accounts', () => {
    expect(
      canCreateManualPortfolioPosition(PORTFOLIO_ACCOUNT_KINDS.livretA),
    ).toBe(false);
    expect(
      canCreateManualPortfolioPosition(PORTFOLIO_ACCOUNT_KINDS.termDeposit),
    ).toBe(false);
    expect(
      canCreateManualPortfolioPosition(PORTFOLIO_ACCOUNT_KINDS.brokerage),
    ).toBe(true);
  });

  it('drives category and trade input mode from the shared behavior object', () => {
    expect(getPortfolioAccountCategory(PORTFOLIO_ACCOUNT_KINDS.pee)).toBe(
      PORTFOLIO_ACCOUNT_CATEGORIES.employeeSavings,
    );
    expect(getPortfolioAccountCategory(PORTFOLIO_ACCOUNT_KINDS.peaPme)).toBe(
      PORTFOLIO_ACCOUNT_CATEGORIES.investment,
    );
    expect(getPortfolioAccountCategory(PORTFOLIO_ACCOUNT_KINDS.crypto)).toBe(
      PORTFOLIO_ACCOUNT_CATEGORIES.crypto,
    );
    expect(
      getPortfolioAccountTradeInputMode(PORTFOLIO_ACCOUNT_KINDS.crypto),
    ).toBe(PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity);
    expect(
      getPortfolioAccountBehavior(PORTFOLIO_ACCOUNT_KINDS.lifeInsurance),
    ).toMatchObject({
      presentationFamily: 'support',
      tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly,
      valuationFamily: 'SUPPORT',
    });
    expect(
      getPortfolioAccountBehavior(PORTFOLIO_ACCOUNT_KINDS.livretA),
    ).toMatchObject({
      presentationFamily: 'balance',
      valuationFamily: 'BALANCE',
    });
  });

  it('requires an opening valuation amount for security-quantity position accounts', () => {
    expect(
      requiresOpeningPositionValuationAmount(
        PORTFOLIO_ACCOUNT_KINDS.pea,
        PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity,
      ),
    ).toBe(true);
    expect(
      requiresOpeningPositionValuationAmount(
        PORTFOLIO_ACCOUNT_KINDS.brokerage,
        PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity,
      ),
    ).toBe(true);
    expect(
      requiresOpeningPositionValuationAmount(
        PORTFOLIO_ACCOUNT_KINDS.crypto,
        PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity,
      ),
    ).toBe(false);
    expect(
      requiresOpeningPositionValuationAmount(
        PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly,
      ),
    ).toBe(false);
  });
});
