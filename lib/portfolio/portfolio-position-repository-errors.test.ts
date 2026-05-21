import { describe, expect, it } from '@jest/globals';

import { isPortfolioPositionIsinUniqueConstraintError } from './portfolio-position-repository-errors';

describe('portfolio position repository errors', () => {
  it('detects the Prisma duplicate ISIN constraint with quoted column names', () => {
    expect(
      isPortfolioPositionIsinUniqueConstraintError({
        code: 'P2002',
        meta: {
          target: ['"portfolioAccountId"', 'isin'],
        },
      }),
    ).toBe(true);
  });

  it('detects the Prisma duplicate ISIN constraint from the dev runtime message', () => {
    expect(
      isPortfolioPositionIsinUniqueConstraintError({
        message:
          'Unique constraint failed on the fields: (`"portfolioAccountId"`, `isin`)',
      }),
    ).toBe(true);
  });

  it('ignores unrelated Prisma unique constraint failures', () => {
    expect(
      isPortfolioPositionIsinUniqueConstraintError({
        code: 'P2002',
        meta: {
          target: ['email'],
        },
      }),
    ).toBe(false);
  });
});
