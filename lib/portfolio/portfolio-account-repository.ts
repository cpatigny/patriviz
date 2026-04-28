/**
 * @fileoverview Prisma-backed portfolio-account repository helpers.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import type {
  PortfolioAccountDetail,
  PortfolioAccountSummary,
} from '@/lib/types/portfolio';

import type { PersistPortfolioAccountInput } from './portfolio-accounts';

/**
 * Lists active portfolio accounts for a single profile in stable UI order.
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
    select: {
      id: true,
      name: true,
      kind: true,
      institution: true,
      currency: true,
      isArchived: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

/**
 * Reads one active portfolio account for a given profile.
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
    select: {
      id: true,
      name: true,
      kind: true,
      institution: true,
      currency: true,
      isArchived: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

/**
 * Persists a new portfolio account for a profile.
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
    select: {
      id: true,
      name: true,
      kind: true,
      institution: true,
      currency: true,
      isArchived: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}
