/**
 * @fileoverview Account-aware copy for manual valuation amount fields.
 */

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type { PortfolioPositionCapabilities } from '@/lib/portfolio/portfolio-position-capabilities';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

/**
 * Returns the visible valuation field copy after adapting generic position
 * capabilities to account wrappers that track one bank balance.
 *
 * @param accountKind Account kind receiving the manual valuation.
 * @param capabilities Position capabilities used as the default copy source.
 * @returns Field label, help, and placeholder copy for the valuation amount.
 */
export function getPortfolioValuationFieldCopy(
  accountKind: PortfolioAccountKind,
  capabilities: Pick<
    PortfolioPositionCapabilities,
    | 'valuationBasisLabel'
    | 'valuationDescription'
    | 'valuationLabel'
    | 'valuationPlaceholder'
  >,
) {
  if (isSingleBalancePortfolioAccountKind(accountKind)) {
    const label =
      accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit
        ? 'Valeur du compte'
        : 'Solde relevé';

    return {
      valuationBasisLabel: label,
      valuationDescription:
        'Saisissez le montant affiché par votre banque à cette date.',
      valuationLabel: label,
      valuationPlaceholder: capabilities.valuationPlaceholder,
    };
  }

  return capabilities;
}
