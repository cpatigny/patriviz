import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import {
  canCreateManualPortfolioPosition,
  isSingleBalancePortfolioAccountKind,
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
      isSingleBalancePortfolioAccountKind(PORTFOLIO_ACCOUNT_KINDS.pee),
    ).toBe(false);
  });

  it('blocks manual position creation for single-balance accounts', () => {
    expect(
      canCreateManualPortfolioPosition(PORTFOLIO_ACCOUNT_KINDS.livretA),
    ).toBe(false);
    expect(
      canCreateManualPortfolioPosition(PORTFOLIO_ACCOUNT_KINDS.livretA),
    ).toBe(false);
    expect(
      canCreateManualPortfolioPosition(PORTFOLIO_ACCOUNT_KINDS.brokerage),
    ).toBe(true);
  });
});
