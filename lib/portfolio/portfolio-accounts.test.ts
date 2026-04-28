import { describe, expect, it, jest } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

import {
  CREATE_PORTFOLIO_ACCOUNT_ERRORS,
  createPortfolioAccount,
  type PersistPortfolioAccount,
} from './portfolio-accounts';

describe('createPortfolioAccount', () => {
  it('rejects a missing name', async () => {
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-id',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        name: '   ',
      }),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.missingName,
    });
    expect(persistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('rejects an invalid account kind', async () => {
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-id',
        kind: 'PER',
        name: 'PEA principal',
      }),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidKind,
    });
    expect(persistPortfolioAccount).not.toHaveBeenCalled();
  });

  it('normalizes and persists a valid portfolio account', async () => {
    const account: PortfolioAccountSummary = {
      id: 'account-id',
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      currency: 'EUR',
      isArchived: false,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    };
    const persistPortfolioAccount =
      jest.fn() as jest.MockedFunction<PersistPortfolioAccount>;
    persistPortfolioAccount.mockResolvedValue(account);

    await expect(
      createPortfolioAccount(persistPortfolioAccount, {
        profileId: 'profile-id',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        name: '  PEA principal  ',
        institution: '  Boursobank  ',
      }),
    ).resolves.toEqual({
      ok: true,
      account,
    });
    expect(persistPortfolioAccount).toHaveBeenCalledWith({
      profileId: 'profile-id',
      name: 'PEA principal',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      institution: 'Boursobank',
      currency: 'EUR',
    });
  });
});
