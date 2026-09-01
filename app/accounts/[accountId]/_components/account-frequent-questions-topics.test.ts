import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { getAccountDetailFaqItems } from './account-detail-faq-content';

import {
  ACCOUNT_FAQ_TOPICS,
  getAccountFaqTopicItemIndexes,
} from './account-frequent-questions-topics';

describe('account frequent-question topics', () => {
  it.each(Object.values(PORTFOLIO_ACCOUNT_KINDS))(
    'keeps each %s topic mapped to existing, unique questions',
    (kind) => {
      const items = getAccountDetailFaqItems(kind);
      expect(new Set(items.map((item) => item.question)).size).toBe(
        items.length,
      );
      for (const topic of Object.values(ACCOUNT_FAQ_TOPICS)) {
        const indexes = getAccountFaqTopicItemIndexes(kind, topic);
        expect(new Set(indexes).size).toBe(indexes.length);
        for (const index of indexes) expect(items[index]).toBeDefined();
      }
    },
  );

  it.each([
    PORTFOLIO_ACCOUNT_KINDS.crypto,
    PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    PORTFOLIO_ACCOUNT_KINDS.livretA,
  ])('does not offer security corporate-action instructions for %s', (kind) => {
    const items = getAccountDetailFaqItems(kind);
    expect(items.some((item) => item.question.includes('fractionnement'))).toBe(
      false,
    );
  });
  it('selects an explicit support subset for an assurance-vie account', () => {
    expect(
      getAccountFaqTopicItemIndexes(
        PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        ACCOUNT_FAQ_TOPICS.supports,
      ),
    ).toEqual([1, 2, 5, 6]);
  });

  it('selects the added fiscal explanations for a PEA', () => {
    expect(
      getAccountFaqTopicItemIndexes(
        PORTFOLIO_ACCOUNT_KINDS.pea,
        ACCOUNT_FAQ_TOPICS.fiscality,
      ),
    ).toEqual([11, 12]);
  });
});
