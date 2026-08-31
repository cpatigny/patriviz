/**
 * @fileoverview Server-safe presentation topics for account FAQ drawers.
 */

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';
import { getAccountDetailFaqItems } from './account-detail-faq-content';
import { getAccountPracticalFaqItems } from './account-faq-practical-guidance';

export const ACCOUNT_FAQ_TOPICS = {
  fiscality: 'fiscality',
  general: 'general',
  operations: 'operations',
  supports: 'supports',
  valuations: 'valuations',
} as const;

export type AccountFaqTopic =
  (typeof ACCOUNT_FAQ_TOPICS)[keyof typeof ACCOUNT_FAQ_TOPICS];

const POSITION_TOPIC_INDEXES = {
  fiscality: [],
  operations: [3],
  supports: [1, 4],
  valuations: [0, 2],
} as const satisfies Record<Exclude<AccountFaqTopic, 'general'>, number[]>;

const BROKERAGE_TOPIC_INDEXES = {
  ...POSITION_TOPIC_INDEXES,
  valuations: [0, 2, 5],
} as const satisfies Record<Exclude<AccountFaqTopic, 'general'>, number[]>;

const CRYPTO_TOPIC_INDEXES = {
  fiscality: [],
  operations: [4],
  supports: [1, 4],
  valuations: [0, 2, 3],
} as const satisfies Record<Exclude<AccountFaqTopic, 'general'>, number[]>;

const SUPPORT_TOPIC_INDEXES = {
  fiscality: [],
  operations: [2],
  supports: [1, 4],
  valuations: [0, 2, 3],
} as const satisfies Record<Exclude<AccountFaqTopic, 'general'>, number[]>;

const LIFE_INSURANCE_TOPIC_INDEXES = {
  fiscality: [],
  operations: [3],
  supports: [1, 2, 5],
  valuations: [0, 3, 4],
} as const satisfies Record<Exclude<AccountFaqTopic, 'general'>, number[]>;

const EMPLOYEE_SAVINGS_TOPIC_INDEXES = {
  fiscality: [1],
  operations: [3],
  supports: [2, 5],
  valuations: [0, 3, 4],
} as const satisfies Record<Exclude<AccountFaqTopic, 'general'>, number[]>;

const BALANCE_TOPIC_INDEXES = {
  fiscality: [],
  operations: [1, 4],
  supports: [],
  valuations: [0, 3],
} as const satisfies Record<Exclude<AccountFaqTopic, 'general'>, number[]>;

const PEL_OR_CEL_TOPIC_INDEXES = {
  ...BALANCE_TOPIC_INDEXES,
  fiscality: [5],
} as const satisfies Record<Exclude<AccountFaqTopic, 'general'>, number[]>;

const TERM_DEPOSIT_TOPIC_INDEXES = {
  fiscality: [],
  operations: [3],
  supports: [],
  valuations: [1, 2],
} as const satisfies Record<Exclude<AccountFaqTopic, 'general'>, number[]>;

const ACCOUNT_FAQ_TOPIC_INDEXES_BY_ACCOUNT_KIND = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: POSITION_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.peaPme]: POSITION_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: BROKERAGE_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: CRYPTO_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: LIFE_INSURANCE_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.pee]: EMPLOYEE_SAVINGS_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.perco]: EMPLOYEE_SAVINGS_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.per]: SUPPORT_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.termDeposit]: TERM_DEPOSIT_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.pel]: PEL_OR_CEL_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.cel]: PEL_OR_CEL_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.livretA]: BALANCE_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.ldds]: BALANCE_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.lep]: BALANCE_TOPIC_INDEXES,
  [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther]: BALANCE_TOPIC_INDEXES,
} as const satisfies Record<
  PortfolioAccountKind,
  Record<Exclude<AccountFaqTopic, 'general'>, readonly number[]>
>;

/**
 * Combines legacy introductory indexes with explicitly tagged practical help.
 * General renders every item and therefore needs no subset indexes.
 *
 * @param accountKind Account kind whose FAQ sequence is being presented.
 * @param topic Requested presentation topic.
 * @returns Source indexes in their original FAQ order.
 */
export function getAccountFaqTopicItemIndexes(
  accountKind: PortfolioAccountKind,
  topic: AccountFaqTopic,
): readonly number[] {
  if (topic === ACCOUNT_FAQ_TOPICS.general) {
    return [];
  }

  const additional = getAccountPracticalFaqItems(accountKind);
  const offset =
    getAccountDetailFaqItems(accountKind).length - additional.length;
  return [
    ...ACCOUNT_FAQ_TOPIC_INDEXES_BY_ACCOUNT_KIND[accountKind][topic],
    ...additional.flatMap((item, index) =>
      item.topic === topic ? [offset + index] : [],
    ),
  ];
}
