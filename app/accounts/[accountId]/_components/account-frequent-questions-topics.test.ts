import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

import {
  ACCOUNT_FAQ_TOPICS,
  getAccountFaqTopicItemIndexes,
} from './account-frequent-questions-topics';

describe('account frequent-question topics', () => {
  it('selects an explicit support subset for an assurance-vie account', () => {
    expect(
      getAccountFaqTopicItemIndexes(
        PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        ACCOUNT_FAQ_TOPICS.supports,
      ),
    ).toEqual([1, 2, 5]);
  });

  it('does not pretend PEA FAQ content is fiscal-specific', () => {
    expect(
      getAccountFaqTopicItemIndexes(
        PORTFOLIO_ACCOUNT_KINDS.pea,
        ACCOUNT_FAQ_TOPICS.fiscality,
      ),
    ).toEqual([]);
  });
});
