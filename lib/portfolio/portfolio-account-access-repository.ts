/**
 * @fileoverview Shared Prisma account-access predicates for portfolio
 * repositories.
 */

import 'server-only';

/**
 * Builds the active account ownership predicate used by mutation lookups.
 *
 * @param profileId Persisted profile owner who must own the active account.
 * @returns Prisma-compatible relation filter for active profile accounts.
 */
export function getActivePortfolioAccountOwnershipFilter(profileId: string) {
  return {
    profileId,
    isArchived: false,
  } as const;
}
