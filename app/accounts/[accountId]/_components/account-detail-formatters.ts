/**
 * @fileoverview Shared presentation formatters for the account detail route.
 */

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import {
  formatFullUtcDate,
  formatMoneyCurrency,
  formatPortfolioQuantity,
  formatSignedMoneyCurrency,
  formatUtcMonthYear,
} from '@/lib/formatters/money';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

const ACCOUNT_DETAIL_DESCRIPTIONS = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]:
    'Retrouvez les opérations passées sur ce PEA et suivez l’évolution de vos lignes au fil du temps.',
  [PORTFOLIO_ACCOUNT_KINDS.peaPme]:
    'Retrouvez les opérations passées sur ce PEA-PME et suivez l’évolution de vos lignes au fil du temps.',
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]:
    'Retrouvez les opérations passées sur ce CTO et suivez l’évolution de vos lignes au fil du temps.',
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]:
    'Retrouvez les opérations passées sur ce contrat et suivez l’évolution de vos supports dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.per]:
    'Retrouvez les opérations passées sur ce PER et suivez l’évolution de vos supports retraite dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.pee]:
    'Retrouvez les opérations passées sur ce PEE et suivez l’évolution de vos supports d’épargne salariale dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.perco]:
    'Retrouvez les opérations passées sur ce PERCO et suivez l’évolution de vos supports d’épargne retraite collective dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.livretA]:
    'Retrouvez les versements, retraits et intérêts de ce livret dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.ldds]:
    'Retrouvez les versements, retraits et intérêts de ce livret dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.lep]:
    'Retrouvez les versements, retraits et intérêts de ce livret dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.pel]:
    'Retrouvez les mouvements et intérêts de ce plan d’épargne bancaire dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.cel]:
    'Retrouvez les mouvements et intérêts de ce plan d’épargne bancaire dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.termDeposit]:
    'Retrouvez le capital placé et les intérêts de ce compte à terme dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther]:
    'Retrouvez les mouvements et intérêts de cette épargne bancaire dans le temps.',
  [PORTFOLIO_ACCOUNT_KINDS.crypto]:
    'Retrouvez les opérations passées sur ce compte crypto et suivez l’évolution de vos actifs dans le temps.',
} as const satisfies Record<PortfolioAccountKind, string>;

/**
 * Formats a persisted UTC date for French account-detail tables.
 *
 * @param value Date to display.
 * @returns Day/month/year display text.
 */
export function formatDate(value: Date) {
  return formatFullUtcDate(value);
}

/**
 * Formats a decimal amount with the account currency.
 *
 * @param amount Decimal string to display.
 * @param currency ISO currency code.
 * @returns Localized currency display text.
 */
export function formatCurrency(amount: string, currency: string) {
  return formatMoneyCurrency(amount, currency);
}

/**
 * Formats a signed numeric amount with an explicit plus or minus sign.
 *
 * @param amount Signed amount.
 * @param currency ISO currency code.
 * @returns Localized signed currency display text.
 */
export function formatSignedCurrency(amount: number, currency: string) {
  return formatSignedMoneyCurrency(amount, currency);
}

/**
 * Builds a stable UTC day key for grouping dated account data.
 *
 * @param date Date to group.
 * @returns YYYY-MM-DD key.
 */
export function getDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Builds a stable UTC month key for grouping transactions.
 *
 * @param date Date to group.
 * @returns YYYY-MM key.
 */
export function getMonthKey(date: Date) {
  return date.toISOString().slice(0, 7);
}

/**
 * Formats a UTC month heading for grouped transaction sections.
 *
 * @param date Date from the target month.
 * @returns Localized month/year display text.
 */
export function formatMonthYear(date: Date) {
  return formatUtcMonthYear(date);
}

/**
 * Formats a quantity while preserving useful precision for fractional assets.
 *
 * @param quantity Decimal quantity string.
 * @returns Localized quantity display text.
 */
export function formatQuantity(quantity: string) {
  return formatPortfolioQuantity(quantity);
}

/**
 * Returns the product-specific description shown in the account detail header.
 *
 * @param accountKind Account kind being viewed.
 * @returns French helper copy for the account detail header.
 */
export function getAccountDetailDescription(accountKind: PortfolioAccountKind) {
  return ACCOUNT_DETAIL_DESCRIPTIONS[accountKind];
}
