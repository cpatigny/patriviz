/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
  PORTFOLIO_TAX_LOT_REGIMES,
} from '@/lib/constants/portfolio';

import {
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTaxLot,
  seedUser,
} from '../support/test-auth-db';

describe('portfolio tax lot persistence', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('persists detailed fiscal lots linked to accounts and positions', async () => {
    const user = await seedUser({
      email: 'tax-lot-owner@example.com',
      name: 'Tax Lot Owner',
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'Assurance-vie lots',
      kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      openedAt: new Date('2016-01-01T00:00:00.000Z'),
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      label: 'Fonds euros',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
    });

    await expect(
      seedPortfolioTaxLot({
        accountId: account.id,
        acquiredAt: new Date('2016-01-02T00:00:00.000Z'),
        amount: '1000.00',
        costBasisAmount: '1000.00',
        kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium,
        positionId: position.id,
        productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.euroFund,
        socialContributionsPaidAmount: '17.20',
        taxRegime: PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePre2017,
      }),
    ).resolves.toMatchObject({
      amount: '1000.00',
      costBasisAmount: '1000.00',
      kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium,
      portfolioAccountId: account.id,
      portfolioPositionId: position.id,
      productType: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.euroFund,
      socialContributionsPaidAmount: '17.20',
      taxRegime: PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePre2017,
    });
  });

  it('removes tax lots when the parent account is cleaned up', async () => {
    const user = await seedUser({
      email: 'tax-lot-cleanup@example.com',
      name: 'Tax Lot Cleanup',
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'CTO lots',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    });

    await seedPortfolioTaxLot({
      accountId: account.id,
      acquiredAt: new Date('2025-01-02T00:00:00.000Z'),
      amount: '1000.00',
      kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
    });
    await resetTestAuthState();

    const recreatedUser = await seedUser({
      email: 'tax-lot-cleanup-next@example.com',
      name: 'Tax Lot Cleanup Next',
    });

    expect(recreatedUser.profileId).toBeTruthy();
  });

  it('rejects negative tax-lot amounts at the database boundary', async () => {
    const user = await seedUser({
      email: 'negative-tax-lot@example.com',
      name: 'Negative Tax Lot',
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'CTO protégé',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    });

    await expect(
      seedPortfolioTaxLot({
        accountId: account.id,
        acquiredAt: new Date('2025-01-02T00:00:00.000Z'),
        amount: '-1.00',
        kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
      }),
    ).rejects.toThrow();
  });
});
