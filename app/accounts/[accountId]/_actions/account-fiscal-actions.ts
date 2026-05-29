'use server';

/**
 * @fileoverview Server actions for account fiscal data loaded after the
 * account detail route response.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { captureServerError } from '@/lib/observability/server-error-tracking';
import { findPrismaPortfolioAccountByIdForProfileIncludingArchived } from '@/lib/portfolio/portfolio-account-repository';
import { listPrismaPortfolioTaxLotsByAccountIdForProfile } from '@/lib/portfolio/tax/lots/portfolio-tax-lot-repository';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import type { PortfolioTaxLotSummary } from '@/lib/types/portfolio';

export type AccountFiscalDataActionResult =
  | {
      data: {
        taxLots: PortfolioTaxLotSummary[];
      };
      status: 'success';
    }
  | {
      message: string;
      status: 'error';
    };

/**
 * Loads fiscal history rows for one account after the initial route payload.
 *
 * @param accountId Account identifier from the authenticated account route.
 * @returns Account tax lots, or a stable error when the account is inaccessible.
 */
export async function loadAccountFiscalDataAction(
  accountId: string,
): Promise<AccountFiscalDataActionResult> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'loadAccountFiscalDataAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.readExpensive,
    scope: accountId,
  });

  if (!rateLimit.ok) {
    return {
      message: rateLimit.message,
      status: 'error',
    };
  }

  const account =
    await findPrismaPortfolioAccountByIdForProfileIncludingArchived(
      currentProfile.profile.id,
      accountId,
    );

  if (!account) {
    return {
      message: "Ce compte n'est plus accessible.",
      status: 'error',
    };
  }

  try {
    return {
      data: {
        taxLots: await listPrismaPortfolioTaxLotsByAccountIdForProfile({
          accountId: account.id,
          profileId: currentProfile.profile.id,
        }),
      },
      status: 'success',
    };
  } catch (error) {
    captureServerError(error, {
      event: 'account.fiscal.load_failed',
      operation: 'load_account_fiscal_data',
      route: '/accounts/[accountId]',
    });

    return {
      message:
        "Les données fiscales n'ont pas pu être chargées pour le moment.",
      status: 'error',
    };
  }
}
