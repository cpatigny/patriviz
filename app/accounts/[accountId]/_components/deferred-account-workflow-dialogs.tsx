'use client';

/**
 * @fileoverview Lazy account-detail workflow dialogs loaded after hydration.
 */

import { lazy, Suspense } from 'react';

import { Archive, Pencil, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import { Button } from '@/components/ui/button';
import { getAddPortfolioPositionDialogCopy } from './account-detail-copy';
import type { ArchivePortfolioAccountButtonProps } from '../../archive-portfolio-account-button';
import type { DeletePortfolioAccountButtonProps } from '../../delete-portfolio-account-button';
import type { EditPortfolioAccountDialogProps } from '../../edit-portfolio-account-dialog';
import type { RestorePortfolioAccountButtonProps } from '../../restore-portfolio-account-button';
import type { AddPortfolioArbitrageDialogProps } from './add-portfolio-arbitrage-dialog';
import type { AddPortfolioPositionDialogProps } from './add-portfolio-position-dialog';
import type { AddPortfolioTransactionDialogProps } from './add-portfolio-transaction-dialog';
import type { AddPortfolioValuationDialogProps } from './add-portfolio-valuation-dialog';
import type { PortfolioImportDialogProps } from './portfolio-import-dialog';

const DeferredPortfolioImportDialog = lazy(() =>
  import('./portfolio-import-dialog').then((module) => ({
    default: module.PortfolioImportDialog,
  })),
);

const DeferredAddPortfolioPositionDialog = lazy(() =>
  import('./add-portfolio-position-dialog').then((module) => ({
    default: module.AddPortfolioPositionDialog,
  })),
);

const DeferredAddPortfolioTransactionDialog = lazy(() =>
  import('./add-portfolio-transaction-dialog').then((module) => ({
    default: module.AddPortfolioTransactionDialog,
  })),
);

const DeferredAddPortfolioArbitrageDialog = lazy(() =>
  import('./add-portfolio-arbitrage-dialog').then((module) => ({
    default: module.AddPortfolioArbitrageDialog,
  })),
);

const DeferredAddPortfolioValuationDialog = lazy(() =>
  import('./add-portfolio-valuation-dialog').then((module) => ({
    default: module.AddPortfolioValuationDialog,
  })),
);

const DeferredEditPortfolioAccountDialog = lazy(() =>
  import('../../edit-portfolio-account-dialog').then((module) => ({
    default: module.EditPortfolioAccountDialog,
  })),
);

const DeferredArchivePortfolioAccountButton = lazy(() =>
  import('../../archive-portfolio-account-button').then((module) => ({
    default: module.ArchivePortfolioAccountButton,
  })),
);

const DeferredDeletePortfolioAccountButton = lazy(() =>
  import('../../delete-portfolio-account-button').then((module) => ({
    default: module.DeletePortfolioAccountButton,
  })),
);

const DeferredRestorePortfolioAccountButton = lazy(() =>
  import('../../restore-portfolio-account-button').then((module) => ({
    default: module.RestorePortfolioAccountButton,
  })),
);

/**
 * Defers the CSV import wizard while preserving its trigger footprint.
 */
export function PortfolioImportDialogDeferred(
  props: PortfolioImportDialogProps,
) {
  return (
    <Suspense fallback={<PortfolioImportDialogLoading {...props} />}>
      <DeferredPortfolioImportDialog {...props} />
    </Suspense>
  );
}

/**
 * Defers the add-position workflow dialog.
 */
export function AddPortfolioPositionDialogDeferred(
  props: AddPortfolioPositionDialogProps,
) {
  return (
    <Suspense fallback={<AddPortfolioPositionDialogLoading {...props} />}>
      <DeferredAddPortfolioPositionDialog {...props} />
    </Suspense>
  );
}

/**
 * Defers the add-transaction workflow dialog.
 */
export function AddPortfolioTransactionDialogDeferred(
  props: AddPortfolioTransactionDialogProps,
) {
  return (
    <Suspense fallback={<AddPortfolioTransactionDialogLoading />}>
      <DeferredAddPortfolioTransactionDialog {...props} />
    </Suspense>
  );
}

/**
 * Defers the add-arbitrage workflow dialog.
 */
export function AddPortfolioArbitrageDialogDeferred(
  props: AddPortfolioArbitrageDialogProps,
) {
  return (
    <Suspense fallback={<AddPortfolioArbitrageDialogLoading />}>
      <DeferredAddPortfolioArbitrageDialog {...props} />
    </Suspense>
  );
}

/**
 * Defers the add-valuation workflow dialog.
 */
export function AddPortfolioValuationDialogDeferred(
  props: AddPortfolioValuationDialogProps,
) {
  return (
    <Suspense fallback={<AddPortfolioValuationDialogLoading {...props} />}>
      <DeferredAddPortfolioValuationDialog {...props} />
    </Suspense>
  );
}

/**
 * Defers the account edit dialog.
 */
export function EditPortfolioAccountDialogDeferred(
  props: EditPortfolioAccountDialogProps,
) {
  return (
    <Suspense fallback={<EditPortfolioAccountDialogLoading />}>
      <DeferredEditPortfolioAccountDialog {...props} />
    </Suspense>
  );
}

/**
 * Defers the account archive confirmation.
 */
export function ArchivePortfolioAccountButtonDeferred(
  props: ArchivePortfolioAccountButtonProps,
) {
  return (
    <Suspense fallback={<ArchivePortfolioAccountButtonLoading />}>
      <DeferredArchivePortfolioAccountButton {...props} />
    </Suspense>
  );
}

/**
 * Defers the account delete confirmation.
 */
export function DeletePortfolioAccountButtonDeferred(
  props: DeletePortfolioAccountButtonProps,
) {
  return (
    <Suspense fallback={<DeletePortfolioAccountButtonLoading />}>
      <DeferredDeletePortfolioAccountButton {...props} />
    </Suspense>
  );
}

/**
 * Defers the account restore action.
 */
export function RestorePortfolioAccountButtonDeferred(
  props: RestorePortfolioAccountButtonProps,
) {
  return (
    <Suspense fallback={<RestorePortfolioAccountButtonLoading />}>
      <DeferredRestorePortfolioAccountButton {...props} />
    </Suspense>
  );
}

function PortfolioImportDialogLoading({
  triggerLabel = 'Importer',
  triggerPresentation = 'default',
}: Partial<PortfolioImportDialogProps>) {
  if (triggerPresentation === 'compactSurface') {
    return (
      <ActionButton
        type="button"
        variant="surface"
        size="compact"
        disabled
        iconStart={<Upload aria-hidden="true" className="size-4" />}
      >
        {triggerLabel}
      </ActionButton>
    );
  }

  return (
    <Button type="button" variant="outline" size="lg" disabled>
      <Upload data-icon="inline-start" className="size-4" />
      <span>{triggerLabel}</span>
    </Button>
  );
}

function AddPortfolioPositionDialogLoading({
  accountKind,
}: Partial<AddPortfolioPositionDialogProps>) {
  const label = accountKind
    ? getAddPortfolioPositionDialogCopy(accountKind).triggerLabel
    : 'Ajouter';

  return (
    <Button type="button" size="lg" disabled>
      <Plus data-icon="inline-start" className="size-4" />
      <span>{label}</span>
    </Button>
  );
}

function AddPortfolioTransactionDialogLoading() {
  return (
    <Button type="button" size="lg" disabled>
      <Plus data-icon="inline-start" className="size-4" />
      <span>Ajouter une opération</span>
    </Button>
  );
}

function AddPortfolioArbitrageDialogLoading() {
  return (
    <Button type="button" variant="outline" size="lg" disabled>
      <span>Ajouter un arbitrage</span>
    </Button>
  );
}

function AddPortfolioValuationDialogLoading({
  triggerLabel = 'Ajouter des valorisations',
  triggerVariant = 'primary',
}: Partial<AddPortfolioValuationDialogProps>) {
  return (
    <Button
      type="button"
      size={triggerVariant === 'warning' ? 'sm' : 'lg'}
      variant={triggerVariant === 'warning' ? 'ghost' : 'default'}
      disabled
    >
      <Plus data-icon="inline-start" className="size-4" />
      <span>{triggerLabel}</span>
    </Button>
  );
}

function EditPortfolioAccountDialogLoading() {
  return (
    <ActionButton
      type="button"
      variant="surface"
      size="compact"
      disabled
      iconStart={<Pencil aria-hidden="true" className="h-4 w-4" />}
    >
      Modifier le compte
    </ActionButton>
  );
}

function ArchivePortfolioAccountButtonLoading() {
  return (
    <ActionButton
      type="button"
      variant="destructive"
      size="compact"
      disabled
      iconStart={<Archive aria-hidden="true" className="h-4 w-4" />}
    >
      Archiver
    </ActionButton>
  );
}

function DeletePortfolioAccountButtonLoading() {
  return (
    <ActionButton
      type="button"
      variant="destructive"
      size="compact"
      disabled
      iconStart={<Trash2 aria-hidden="true" className="h-4 w-4" />}
    >
      Supprimer définitivement
    </ActionButton>
  );
}

function RestorePortfolioAccountButtonLoading() {
  return (
    <ActionButton
      type="button"
      variant="surface"
      size="compact"
      disabled
      iconStart={<RotateCcw aria-hidden="true" className="h-4 w-4" />}
    >
      Restaurer
    </ActionButton>
  );
}
