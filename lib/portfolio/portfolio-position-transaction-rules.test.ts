import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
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

  it('uses balance wording for bank savings account operations', () => {
    expect(
      getPortfolioTransactionKindDisplayLabel(
        PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        PORTFOLIO_POSITION_ASSET_TYPES.cash,
        PORTFOLIO_ACCOUNT_KINDS.livretA,
      ),
    ).toBe('Solde initial');
    expect(
      getPortfolioTransactionKindDisplayLabel(
        PORTFOLIO_TRANSACTION_KINDS.sell,
        PORTFOLIO_POSITION_ASSET_TYPES.cash,
        PORTFOLIO_ACCOUNT_KINDS.livretA,
      ),
    ).toBe('Retrait');
  });

  it('uses term deposit wording for the initial funding movement', () => {
    expect(
      getPortfolioTransactionKindDisplayLabel(
        PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        PORTFOLIO_POSITION_ASSET_TYPES.cash,
        PORTFOLIO_ACCOUNT_KINDS.termDeposit,
      ),
    ).toBe('Versement initial');
  });

  it('uses support wording for employee savings account operations', () => {
    expect(
      getPortfolioTransactionKindDisplayLabel(
        PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        PORTFOLIO_POSITION_ASSET_TYPES.fund,
        PORTFOLIO_ACCOUNT_KINDS.pee,
      ),
    ).toBe('Position initiale');
    expect(
      getPortfolioTransactionKindDisplayLabel(
        PORTFOLIO_TRANSACTION_KINDS.sell,
        PORTFOLIO_POSITION_ASSET_TYPES.fund,
        PORTFOLIO_ACCOUNT_KINDS.perco,
      ),
    ).toBe('Déblocage');
    expect(
      getPortfolioTransactionKindDisplayLabel(
        PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
        PORTFOLIO_POSITION_ASSET_TYPES.fund,
        PORTFOLIO_ACCOUNT_KINDS.perco,
      ),
    ).toBe('Arbitrage sortant');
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
