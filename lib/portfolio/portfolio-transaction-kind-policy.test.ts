import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';

import {
  getPortfolioAccountLevelTransactionKinds,
  getPortfolioPositionLinkedTransactionKinds,
  isPortfolioAccountLevelTransactionKind,
  isPortfolioArbitrageAllowedForAccountKind,
  isPortfolioPositionLinkedTransactionKind,
  isPortfolioTransactionKindAllowedForAccountKind,
} from './portfolio-transaction-kind-policy';

describe('portfolio transaction-kind policy', () => {
  it('keeps account-level cash movements out of single-balance accounts', () => {
    expect(
      getPortfolioAccountLevelTransactionKinds(PORTFOLIO_ACCOUNT_KINDS.livretA),
    ).toEqual([]);
    expect(
      isPortfolioAccountLevelTransactionKind(
        PORTFOLIO_ACCOUNT_KINDS.livretA,
        PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      ),
    ).toBe(false);
    expect(
      isPortfolioTransactionKindAllowedForAccountKind(
        PORTFOLIO_ACCOUNT_KINDS.livretA,
        PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      ),
    ).toBe(false);
  });

  it('allows account-level cash movements for multi-position accounts', () => {
    expect(
      getPortfolioAccountLevelTransactionKinds(PORTFOLIO_ACCOUNT_KINDS.pea),
    ).toEqual(
      expect.arrayContaining([
        PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
        PORTFOLIO_TRANSACTION_KINDS.fee,
      ]),
    );
    expect(
      isPortfolioAccountLevelTransactionKind(
        PORTFOLIO_ACCOUNT_KINDS.pea,
        PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      ),
    ).toBe(true);
  });

  it('uses the same account policy for position-linked operations', () => {
    expect(
      getPortfolioPositionLinkedTransactionKinds(
        PORTFOLIO_ACCOUNT_KINDS.crypto,
      ),
    ).toEqual(
      expect.arrayContaining([
        PORTFOLIO_TRANSACTION_KINDS.buy,
        PORTFOLIO_TRANSACTION_KINDS.sell,
      ]),
    );
    expect(
      isPortfolioPositionLinkedTransactionKind(
        PORTFOLIO_ACCOUNT_KINDS.crypto,
        PORTFOLIO_TRANSACTION_KINDS.dividend,
      ),
    ).toBe(false);
    expect(
      isPortfolioTransactionKindAllowedForAccountKind(
        PORTFOLIO_ACCOUNT_KINDS.crypto,
        PORTFOLIO_TRANSACTION_KINDS.dividend,
      ),
    ).toBe(false);
  });

  it('keeps raw arbitrage rows out of the generic transaction picker', () => {
    expect(
      getPortfolioPositionLinkedTransactionKinds(
        PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      ),
    ).not.toEqual(
      expect.arrayContaining([
        PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
        PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
      ]),
    );
    expect(
      isPortfolioTransactionKindAllowedForAccountKind(
        PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
      ),
    ).toBe(false);
  });

  it('allows paired arbitrage only for assurance-vie and retirement or employee savings wrappers', () => {
    for (const accountKind of [
      PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      PORTFOLIO_ACCOUNT_KINDS.per,
      PORTFOLIO_ACCOUNT_KINDS.pee,
      PORTFOLIO_ACCOUNT_KINDS.perco,
    ]) {
      expect(isPortfolioArbitrageAllowedForAccountKind(accountKind)).toBe(true);
    }

    for (const accountKind of [
      PORTFOLIO_ACCOUNT_KINDS.pea,
      PORTFOLIO_ACCOUNT_KINDS.brokerage,
      PORTFOLIO_ACCOUNT_KINDS.crypto,
      PORTFOLIO_ACCOUNT_KINDS.livretA,
    ]) {
      expect(isPortfolioArbitrageAllowedForAccountKind(accountKind)).toBe(
        false,
      );
    }
  });
});
