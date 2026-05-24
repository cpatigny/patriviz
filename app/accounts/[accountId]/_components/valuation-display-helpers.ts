/**
 * @fileoverview Pure display and grouping helpers for valuation history.
 */

import { PORTFOLIO_POSITION_ASSET_TYPE_LABELS } from '@/lib/constants/portfolio';
import { getExpectedPortfolioValuationPositionsAtDate } from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { getAccountDetailSubjectCopy } from './account-detail-copy';
import { getDateKey } from './account-detail-formatters';
import { groupAccountDetailItems } from './account-detail-section-primitives';
import type { AccountHistoryFilterOption } from './account-history-filters';

const MAX_VISIBLE_MISSING_POSITION_LABELS = 3;

export function getValuationSnapshotSearchText(
  snapshot: PortfolioValuationSnapshotSummary,
) {
  return [
    snapshot.positionLabel,
    snapshot.positionSymbol,
    PORTFOLIO_POSITION_ASSET_TYPE_LABELS[snapshot.positionAssetType],
    snapshot.value,
  ]
    .filter(Boolean)
    .join(' ');
}

export function getValuationPositionFilterOptions(
  snapshots: readonly PortfolioValuationSnapshotSummary[],
): AccountHistoryFilterOption[] {
  const optionsByPosition = new Map<string, AccountHistoryFilterOption>();

  for (const snapshot of snapshots) {
    if (optionsByPosition.has(snapshot.portfolioPositionId)) {
      continue;
    }

    optionsByPosition.set(snapshot.portfolioPositionId, {
      label: snapshot.positionSymbol
        ? `${snapshot.positionLabel} · ${snapshot.positionSymbol}`
        : snapshot.positionLabel,
      value: snapshot.portfolioPositionId,
    });
  }

  return Array.from(optionsByPosition.values());
}

export function getValuationSnapshotMetadata(
  accountKind: PortfolioAccountKind,
  snapshot: PortfolioValuationSnapshotSummary,
) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

  if (subjectCopy.singular === 'solde') {
    return 'Solde saisi';
  }

  return [
    PORTFOLIO_POSITION_ASSET_TYPE_LABELS[snapshot.positionAssetType],
    snapshot.positionSymbol,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function getValuationGroupDescription(
  snapshotsCount: number,
  accountKind: PortfolioAccountKind,
) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

  if (subjectCopy.singular === 'solde') {
    return 'Solde valorisé';
  }

  return `${snapshotsCount} ${formatSubjectCount(subjectCopy.singular, snapshotsCount)} ${formatValuedAdjective(subjectCopy.singular, snapshotsCount)}`;
}

export function getCompactValuationGroupDescription(
  snapshotsCount: number,
  accountKind: PortfolioAccountKind,
) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

  if (subjectCopy.singular === 'solde') {
    return 'Solde';
  }

  return `${snapshotsCount} ${formatSubjectCount(subjectCopy.singular, snapshotsCount)}`;
}

export function getValuationHistoryCopy(
  accountKind: PortfolioAccountKind,
  canCreateValuations: boolean,
) {
  const subjectCopy = getAccountDetailSubjectCopy(accountKind);

  if (canCreateValuations && subjectCopy.singular === 'solde') {
    return {
      emptyDescription:
        'Enregistrez le solde du compte à une date donnée pour suivre son évolution.',
      emptyTitle: 'Aucune valorisation pour le moment',
    };
  }

  if (canCreateValuations) {
    if (subjectCopy.singular === 'support') {
      return {
        emptyDescription:
          "Enregistrez la valeur d'un support à une date donnée, puis ajoutez-en d'autres au fil du temps pour suivre l'évolution globale du plan.",
        emptyTitle: 'Aucune valorisation pour le moment',
      };
    }

    return {
      emptyDescription:
        "Enregistrez la valeur d'une position à une date donnée, puis ajoutez-en d'autres au fil du temps pour suivre l'évolution globale du compte.",
      emptyTitle: 'Aucune valorisation pour le moment',
    };
  }

  if (subjectCopy.singular === 'solde') {
    return {
      emptyDescription:
        "Ce type de compte se suit avec un solde unique. Le solde doit être créé automatiquement ou importé avant d'être valorisé.",
      emptyTitle: 'Aucun solde à valoriser',
    };
  }

  return {
    emptyDescription: `Une valorisation doit être rattachée à ${subjectCopy.singular === 'position' ? 'une' : 'un'} ${subjectCopy.singular} suivi. Ajoutez ${subjectCopy.singular === 'position' ? 'une' : 'un'} ${subjectCopy.singular}, puis revenez ici pour enregistrer sa valeur à une date donnée.`,
    emptyTitle: `Ajoutez d'abord ${subjectCopy.singular === 'position' ? 'une' : 'un'} ${subjectCopy.singular}`,
  };
}

export function formatSubjectCount(subject: string, count: number) {
  return `${subject}${count > 1 ? 's' : ''}`;
}

export function formatValuedAdjective(subject: string, count: number) {
  if (subject === 'position') {
    return `valorisée${count > 1 ? 's' : ''}`;
  }

  return `valorisé${count > 1 ? 's' : ''}`;
}

export function groupValuationSnapshotsByDate(
  snapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  return groupAccountDetailItems(snapshots, (snapshot) =>
    getDateKey(snapshot.valuedAt),
  );
}

export function getValuationGroups({
  accountKind,
  positions,
  snapshots,
  transactions,
  valuationCoverageByDate,
}: {
  accountKind: PortfolioAccountKind;
  positions: readonly PortfolioPositionHoldingSummary[];
  snapshots: readonly PortfolioValuationSnapshotSummary[];
  transactions: readonly PortfolioTransactionSummary[];
  valuationCoverageByDate?:
    | Record<string, PortfolioPositionHoldingSummary[]>
    | undefined;
}) {
  return groupValuationSnapshotsByDate(snapshots).map(
    ([dateKey, datedSnapshots]) => {
      const firstSnapshot = datedSnapshots[0];
      const valuedPositionIds = new Set(
        datedSnapshots.map((snapshot) => snapshot.portfolioPositionId),
      );
      const serverMissingPositions = valuationCoverageByDate?.[dateKey];
      const expectedPositions =
        serverMissingPositions || !firstSnapshot
          ? []
          : getExpectedPortfolioValuationPositionsAtDate(
              accountKind,
              positions,
              transactions,
              snapshots,
              firstSnapshot.valuedAt,
            );

      return {
        dateKey,
        missingPositions:
          serverMissingPositions ??
          expectedPositions.filter(
            (position) => !valuedPositionIds.has(position.id),
          ),
        snapshots: datedSnapshots,
      };
    },
  );
}

export function shouldShowValuationCoverageNotice(
  group: ReturnType<typeof getValuationGroups>[number],
  readOnly: boolean,
  hasActiveFilters: boolean,
) {
  return !readOnly && !hasActiveFilters && group.missingPositions.length > 0;
}

export function formatMissingPositionLabels(
  missingPositions: readonly PortfolioPositionHoldingSummary[],
) {
  const visibleLabels = missingPositions
    .slice(0, MAX_VISIBLE_MISSING_POSITION_LABELS)
    .map((position) => position.label);
  const remainingCount = missingPositions.length - visibleLabels.length;

  return remainingCount > 0
    ? `${visibleLabels.join(', ')} et ${remainingCount} autre${remainingCount > 1 ? 's' : ''}`
    : visibleLabels.join(', ');
}

export function getValuationGroupTotal(
  snapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  return snapshots
    .reduce((total, snapshot) => total + Number(snapshot.value), 0)
    .toFixed(2);
}

export function isLinkedToArchivedPosition(
  snapshot: PortfolioValuationSnapshotSummary,
  activePositionIds: ReadonlySet<string>,
) {
  return !activePositionIds.has(snapshot.portfolioPositionId);
}
