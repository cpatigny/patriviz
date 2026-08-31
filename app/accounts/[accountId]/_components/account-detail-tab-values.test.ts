import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import {
  ACCOUNT_DETAIL_TAB_VALUES,
  parseAccountDetailTabSearchParam,
  parseAccountDetailTabValue,
  resolveAccountDetailTabForAccount,
} from './account-detail-tab-values';

describe('account detail tab values', () => {
  it('parses the fiscal destination without changing the positions default', () => {
    expect(parseAccountDetailTabValue('fiscal')).toBe('fiscal');
    expect(parseAccountDetailTabSearchParam({})).toBe(
      ACCOUNT_DETAIL_TAB_VALUES.positions,
    );
    expect(parseAccountDetailTabSearchParam({ tab: 'unknown' })).toBe(
      ACCOUNT_DETAIL_TAB_VALUES.positions,
    );
  });

  it('falls back to positions only after fiscal eligibility is known', () => {
    expect(
      resolveAccountDetailTabForAccount(
        ACCOUNT_DETAIL_TAB_VALUES.fiscal,
        PORTFOLIO_ACCOUNT_KINDS.pea,
      ),
    ).toBe(ACCOUNT_DETAIL_TAB_VALUES.fiscal);
    expect(
      resolveAccountDetailTabForAccount(
        ACCOUNT_DETAIL_TAB_VALUES.fiscal,
        PORTFOLIO_ACCOUNT_KINDS.livretA,
      ),
    ).toBe(ACCOUNT_DETAIL_TAB_VALUES.positions);
  });
});
