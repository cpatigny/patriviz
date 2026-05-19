/**
 * @fileoverview Read-only repository for building a privacy-safe user data
 * export from profile-owned Patriviz records.
 */

import { prisma } from '@/lib/prisma';

export type FindProfileDataExportInput = {
  profileId: string;
  userId: string;
};

/**
 * Loads the current user's exportable Patriviz data without session tokens or
 * provider secrets.
 *
 * @param input Current profile and user identifiers.
 * @returns User identity, profile settings, portfolio records, and import data.
 */
export async function findProfileDataExport(input: FindProfileDataExportInput) {
  const [user, profile] = await Promise.all([
    prisma.user.findFirst({
      where: {
        deletedAt: null,
        id: input.userId,
        profileId: input.profileId,
      },
      select: {
        accounts: {
          select: {
            provider: true,
            providerAccountId: true,
            type: true,
          },
        },
        email: true,
        emailVerified: true,
        id: true,
        image: true,
        name: true,
        role: true,
      },
    }),
    prisma.profile.findFirst({
      where: {
        deletedAt: null,
        id: input.profileId,
      },
      select: {
        createdAt: true,
        displayName: true,
        id: true,
        portfolioAccounts: {
          orderBy: { createdAt: 'asc' },
          select: {
            createdAt: true,
            currency: true,
            id: true,
            institution: true,
            isArchived: true,
            kind: true,
            name: true,
            openedAt: true,
            perAnnuityStartAge: true,
            perAnnuityType: true,
            perContributionDeductibility: true,
            perDeductedContributionShareBps: true,
            positions: {
              orderBy: { createdAt: 'asc' },
              select: {
                assetType: true,
                bondCouponRate: true,
                bondIssuer: true,
                bondMaturityDate: true,
                bondNominalValue: true,
                createdAt: true,
                cryptoCustody: true,
                cryptoNetwork: true,
                fundProvider: true,
                fundShareClass: true,
                id: true,
                isArchived: true,
                isin: true,
                label: true,
                scpiSharePrice: true,
                scpiWithdrawalPrice: true,
                symbol: true,
                updatedAt: true,
                valuationSnapshots: {
                  orderBy: [{ valuedAt: 'asc' }, { createdAt: 'asc' }],
                  select: {
                    createdAt: true,
                    id: true,
                    source: true,
                    updatedAt: true,
                    value: true,
                    valuedAt: true,
                  },
                },
              },
            },
            taxExitMode: true,
            taxImportBatches: {
              orderBy: { createdAt: 'asc' },
              select: {
                createdAt: true,
                fileName: true,
                id: true,
                kind: true,
                metadata: true,
                rowCount: true,
                rows: {
                  orderBy: { rowIndex: 'asc' },
                  select: {
                    createdAt: true,
                    errorMessage: true,
                    id: true,
                    normalizedData: true,
                    rawData: true,
                    rowIndex: true,
                    status: true,
                    updatedAt: true,
                  },
                },
                status: true,
                updatedAt: true,
              },
            },
            taxLots: {
              orderBy: [{ acquiredAt: 'asc' }, { createdAt: 'asc' }],
              select: {
                acquiredAt: true,
                amount: true,
                availableAt: true,
                costBasisAmount: true,
                createdAt: true,
                currency: true,
                disposedAt: true,
                feeAmount: true,
                id: true,
                kind: true,
                metadata: true,
                notes: true,
                portfolioPositionId: true,
                productType: true,
                quantity: true,
                socialContributionsPaidAmount: true,
                sourceImportRowId: true,
                sourceTransactionId: true,
                taxableProductAmount: true,
                taxRegime: true,
                unitPrice: true,
                updatedAt: true,
              },
            },
            transactions: {
              orderBy: [{ executedAt: 'asc' }, { createdAt: 'asc' }],
              select: {
                amount: true,
                assetIsin: true,
                assetLabel: true,
                assetSymbol: true,
                assetType: true,
                createdAt: true,
                currency: true,
                description: true,
                executedAt: true,
                feeAmount: true,
                id: true,
                kind: true,
                portfolioPositionId: true,
                quantity: true,
                transactionGroupId: true,
                unitPrice: true,
                updatedAt: true,
              },
            },
            updatedAt: true,
          },
        },
        taxCapitalLossCarryforwardAmount: true,
        taxCapitalLossCarryforwards: {
          orderBy: { taxYear: 'asc' },
          select: {
            amount: true,
            createdAt: true,
            id: true,
            notes: true,
            taxYear: true,
            updatedAt: true,
          },
        },
        taxCapitalLossCarryforwardTaxYear: true,
        taxHouseholdStatus: true,
        taxMarginalIncomeRate: true,
        updatedAt: true,
      },
    }),
  ]);

  if (!user || !profile) {
    return null;
  }

  return {
    exportedAt: new Date(),
    profile,
    schemaVersion: 1,
    user,
  };
}
