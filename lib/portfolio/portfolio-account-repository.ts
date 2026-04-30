/**
 * @fileoverview Prisma-backed portfolio-account repository helpers.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import type {
  PortfolioAccountDetail,
  PortfolioAccountSummary,
} from '@/lib/types/portfolio';

import type {
  PersistPortfolioAccountInput,
  UpdatePersistPortfolioAccountInput,
} from './portfolio-accounts';

/**
 * Lists active portfolio accounts for a single profile in stable UI order.
 *
 * @param profileId Persisted profile owner whose accounts should be listed.
 * @returns Active investment accounts sorted for stable dashboard rendering.
 */
export async function listPrismaPortfolioAccountsByProfileId(
  profileId: string,
): Promise<PortfolioAccountSummary[]> {
  return prisma.portfolioAccount.findMany({
    where: {
      profileId,
      isArchived: false,
    },
    orderBy: [{ createdAt: 'asc' }],
    select: portfolioAccountSelect,
  });
}

/**
 * Reads one active portfolio account for a given profile.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate account identifier.
 * @returns One active account detail row or `null` when inaccessible.
 */
export async function findPrismaPortfolioAccountByIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioAccountDetail | null> {
  return prisma.portfolioAccount.findFirst({
    where: {
      id: accountId,
      profileId,
      isArchived: false,
    },
    select: portfolioAccountSelect,
  });
}

/**
 * Persists a new portfolio account for a profile.
 *
 * @param input Normalized account payload ready for persistence.
 * @returns The created account summary row used by the UI.
 */
export async function createPrismaPortfolioAccount(
  input: PersistPortfolioAccountInput,
): Promise<PortfolioAccountSummary> {
  return prisma.portfolioAccount.create({
    data: {
      profileId: input.profileId,
      name: input.name,
      kind: input.kind,
      institution: input.institution,
      currency: input.currency,
    },
    select: portfolioAccountSelect,
  });
}

/**
 * Updates one existing portfolio account.
 *
 * @param input Normalized account update payload ready for persistence.
 * @returns The updated account summary row used by the UI.
 */
export async function updatePrismaPortfolioAccount(
  input: UpdatePersistPortfolioAccountInput,
): Promise<PortfolioAccountSummary> {
  return prisma.portfolioAccount.update({
    where: {
      id: input.accountId,
    },
    data: {
      name: input.name,
      kind: input.kind,
      institution: input.institution,
    },
    select: portfolioAccountSelect,
  });
}

/**
 * Archives one existing portfolio account.
 *
 * @param accountId Identifier of the account that should leave active lists.
 */
export async function archivePrismaPortfolioAccount(accountId: string) {
  await prisma.portfolioAccount.update({
    where: {
      id: accountId,
    },
    data: {
      isArchived: true,
    },
  });
}

const portfolioAccountSelect = {
  id: true,
  name: true,
  kind: true,
  institution: true,
  currency: true,
  isArchived: true,
  createdAt: true,
  updatedAt: true,
} as const;
