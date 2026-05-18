/**
 * @fileoverview Shared account-kind icon mapping for portfolio account cards.
 */

import {
  Bitcoin,
  BriefcaseBusiness,
  Landmark,
  PiggyBank,
  Umbrella,
  type LucideProps,
} from 'lucide-react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

const portfolioAccountKindIcons = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: Landmark,
  [PORTFOLIO_ACCOUNT_KINDS.peaPme]: Landmark,
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: Umbrella,
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: BriefcaseBusiness,
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: Bitcoin,
  [PORTFOLIO_ACCOUNT_KINDS.per]: PiggyBank,
  [PORTFOLIO_ACCOUNT_KINDS.pee]: PiggyBank,
  [PORTFOLIO_ACCOUNT_KINDS.perco]: PiggyBank,
  [PORTFOLIO_ACCOUNT_KINDS.livretA]: PiggyBank,
  [PORTFOLIO_ACCOUNT_KINDS.ldds]: PiggyBank,
  [PORTFOLIO_ACCOUNT_KINDS.lep]: PiggyBank,
  [PORTFOLIO_ACCOUNT_KINDS.pel]: PiggyBank,
  [PORTFOLIO_ACCOUNT_KINDS.cel]: PiggyBank,
  [PORTFOLIO_ACCOUNT_KINDS.termDeposit]: PiggyBank,
  [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther]: PiggyBank,
} as const;

type PortfolioAccountKindIconProps = LucideProps & {
  kind: PortfolioAccountKind;
};

/**
 * Renders the canonical icon for one portfolio account kind.
 *
 * @param kind Portfolio account kind whose icon should be rendered.
 * @returns The matching Lucide account-kind icon.
 */
export function PortfolioAccountKindIcon({
  kind,
  ...props
}: PortfolioAccountKindIconProps) {
  const Icon = portfolioAccountKindIcons[kind];

  return <Icon {...props} />;
}
