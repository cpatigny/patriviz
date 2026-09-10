'use client';

/**
 * @fileoverview Public calculator scenario action bar.
 */

import {
  Copy,
  CopyPlus,
  FolderOpen,
  GitCompareArrows,
  Link2Off,
  Pencil,
  Save,
  Share2,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogCancelButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  ANALYTICS_CALCULATOR_TYPES,
  ANALYTICS_EVENTS,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
  type AnalyticsCalculatorType,
  captureAnalyticsEvent,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

import { SavedScenariosDrawer } from './saved-scenarios-drawer';
import {
  buildScenarioShareUrl,
  getCanonicalCalculatorUrl,
} from './scenario-serialization';
import { sharedScenarioPayloadSchema } from './scenario-schemas';
import {
  CALCULATOR_SCENARIO_VERSION,
  type CalculatorScenarioEnvelope,
  type CalculatorScenarioInput,
  type CalculatorScenarioKind,
  type CalculatorScenarioSource,
} from './scenario-types';
import {
  createSharedScenarioPayload,
  normalizeScenarioName,
} from './scenario-utils';
import { useCalculatorScenarios } from './use-calculator-scenarios';

type ScenarioResultSummary = {
  label: string;
  status: string;
  value: number | null;
};

type CalculatorScenarioActionsProps = {
  calculator: CalculatorScenarioKind;
  currentInput: CalculatorScenarioInput;
  defaultName: string;
  getResultSummary: (input: CalculatorScenarioInput) => ScenarioResultSummary;
  initialSource: CalculatorScenarioSource;
  /** Prevents persisting committed values while a displayed field draft is pending. */
  inputReady?: boolean;
  onApplyInput: (input: CalculatorScenarioInput) => void;
  onScenarioApplied?: (label: string) => void;
};

const SCENARIO_ACTION_BUTTON_CLASS =
  'max-w-full justify-start whitespace-normal border-border bg-transparent text-left text-foreground hover:bg-foreground/5 dark:bg-transparent dark:text-white dark:hover:bg-white/[0.06]';
const SCENARIO_PRIMARY_ACTION_BUTTON_CLASS =
  'max-w-full justify-start whitespace-normal border-app-divider-accent-soft bg-app-accent-muted/20 text-left text-foreground hover:border-accent/60 hover:bg-app-accent-muted/45 dark:text-white dark:hover:bg-app-accent-muted/35';
const DIALOG_CANCEL_BUTTON_CLASS =
  'h-11 rounded-xl border-border bg-transparent px-4 text-sm font-medium text-zinc-200 hover:border-app-border-hover hover:bg-muted hover:text-white focus-visible:ring-white/20';
const DIALOG_PRIMARY_BUTTON_CLASS = 'h-11 rounded-xl px-4 text-sm font-medium';
const SCENARIO_INCOMPLETE_ACTION_HINT =
  'Complétez les champs requis pour activer l’enregistrement et le partage avec données.';

const SCENARIO_CALCULATOR_ANALYTICS = {
  'modified-dietz': {
    pathname: APP_ROUTES.modifiedDietzCalculator,
    type: ANALYTICS_CALCULATOR_TYPES.modifiedDietz,
  },
  'portfolio-performance': {
    pathname: APP_ROUTES.performancePortfolioCalculator,
    type: ANALYTICS_CALCULATOR_TYPES.portfolioPerformance,
  },
  twr: {
    pathname: APP_ROUTES.twrCalculator,
    type: ANALYTICS_CALCULATOR_TYPES.twr,
  },
  xirr: {
    pathname: APP_ROUTES.xirrPortfolioCalculator,
    type: ANALYTICS_CALCULATOR_TYPES.tri,
  },
} as const satisfies Record<
  CalculatorScenarioKind,
  { pathname: string; type: AnalyticsCalculatorType }
>;

function noop() {
  return undefined;
}

function captureScenarioAction(
  calculator: CalculatorScenarioKind,
  action: (typeof ANALYTICS_PUBLIC_ACTIONS)[keyof typeof ANALYTICS_PUBLIC_ACTIONS],
) {
  const analytics = SCENARIO_CALCULATOR_ANALYTICS[calculator];

  captureAnalyticsEvent(ANALYTICS_EVENTS.publicActionClicked, {
    action,
    calculator_type: analytics.type,
    pathname: analytics.pathname,
    source: ANALYTICS_SOURCES.public,
  });
}

type ScenarioNameDialogState = {
  defaultName: string;
  mode: 'copy' | 'save';
} | null;

type VariantRenameDialogState = {
  id: string;
  label: string;
} | null;

/**
 * Renders scenario save, duplicate, share, and drawer controls.
 *
 * @param props Scenario action props.
 * @returns Calculator scenario action panel.
 */
export function CalculatorScenarioActions({
  calculator,
  currentInput,
  defaultName,
  getResultSummary,
  initialSource,
  inputReady = true,
  onApplyInput,
  onScenarioApplied = noop,
}: CalculatorScenarioActionsProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [nameDialog, setNameDialog] = useState<ScenarioNameDialogState>(null);
  const [variantRenameDialog, setVariantRenameDialog] =
    useState<VariantRenameDialogState>(null);
  const [shareDataDialogOpen, setShareDataDialogOpen] = useState(false);
  const [hasScenarioHash, setHasScenarioHash] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.location.hash.startsWith('#scenario='),
  );
  const scenarios = useCalculatorScenarios({
    calculator,
    currentInput,
    initialSource,
    onApplyInput,
  });
  const sameCalculatorSavedScenarios = useMemo(
    () =>
      scenarios.savedScenarios.filter(
        (scenario) => scenario.calculator === calculator,
      ),
    [calculator, scenarios.savedScenarios],
  );
  const comparison = getScenarioComparison({
    getResultSummary,
    variants: scenarios.variants,
  });
  const scenarioReadiness = useMemo(
    () =>
      inputReady
        ? getScenarioReadiness(calculator, currentInput)
        : {
            canPersist: false,
            description:
              'Corrigez ou validez les dates saisies avant d’enregistrer ou de partager ce calcul.',
          },
    [calculator, currentInput, inputReady],
  );

  async function copyText(value: string) {
    await navigator.clipboard?.writeText(value);
  }

  async function shareEmptyCalculator() {
    captureScenarioAction(
      calculator,
      ANALYTICS_PUBLIC_ACTIONS.calculatorScenarioSharedEmpty,
    );
    await copyText(getCanonicalCalculatorUrl(window.location));
    toast.success('Lien du calculateur vide copié.');
  }

  async function copyScenarioShareUrl() {
    const url = buildScenarioShareUrl(
      window.location,
      createSharedScenarioPayload({
        calculator,
        scenarioInput: currentInput,
      }),
    );

    if (!url) {
      scenarios.setMessage(
        'Ce scénario contient trop de données pour être partagé par lien. Vous pouvez l’enregistrer sur cet appareil ou l’exporter.',
      );
      return;
    }

    await copyText(url);
    captureScenarioAction(
      calculator,
      ANALYTICS_PUBLIC_ACTIONS.calculatorScenarioDataShareConfirmed,
    );
    setShareDataDialogOpen(false);
    toast.success('Lien prérempli copié.');
  }

  function saveScenario() {
    captureScenarioAction(
      calculator,
      ANALYTICS_PUBLIC_ACTIONS.calculatorScenarioSaveStarted,
    );
    setNameDialog({ defaultName, mode: 'save' });
  }

  function saveScenarioCopy() {
    captureScenarioAction(
      calculator,
      ANALYTICS_PUBLIC_ACTIONS.calculatorScenarioSaveStarted,
    );
    setNameDialog({ defaultName: `${defaultName} — copie`, mode: 'copy' });
  }

  function submitScenarioName(name: string) {
    scenarios.saveCurrentScenario(name);
    captureScenarioAction(
      calculator,
      ANALYTICS_PUBLIC_ACTIONS.calculatorScenarioSaved,
    );
    setNameDialog(null);
  }

  function duplicateSavedScenario(scenario: CalculatorScenarioEnvelope) {
    scenarios.duplicateSavedScenario(scenario);
  }

  function removeHashFromUrl() {
    window.history.replaceState(
      null,
      '',
      getCanonicalCalculatorUrl(window.location),
    );
    setHasScenarioHash(false);
    scenarios.setMessage('Les données ont été retirées du lien affiché.');
  }

  function openSavedScenario(scenario: CalculatorScenarioEnvelope) {
    scenarios.openSavedScenario(scenario);
    setDrawerOpen(false);
    window.setTimeout(() => onScenarioApplied(scenario.name), 0);
  }

  return (
    <Card className="px-5 py-5">
      <CardTitle size="lg">Enregistrer ce calcul</CardTitle>
      <CardDescription className="mt-3">
        Gardez une copie locale de votre saisie, comparez deux hypothèses ou
        copiez un lien prérempli. Les scénarios locaux restent dans ce
        navigateur et aucun montant n’est envoyé à Patriviz.
      </CardDescription>
      <ScenarioStatusCard
        readiness={scenarioReadiness}
        sourceLabel={scenarios.sourceLabel}
        storageAvailable={scenarios.storageAvailable}
      />
      <ScenarioConflictCard
        conflict={Boolean(scenarios.conflict)}
        onKeepCurrent={() => scenarios.setConflict(null)}
        onReload={scenarios.reloadConflictingSavedScenario}
        onSaveCopy={saveScenarioCopy}
      />
      <ScenarioVariantsCard
        activeVariantId={scenarios.activeVariantId}
        comparison={comparison}
        getResultSummary={getResultSummary}
        onOpenVariant={scenarios.openVariant}
        onScenarioApplied={onScenarioApplied}
        onRemoveVariant={scenarios.removeVariant}
        onRenameVariant={(variant) =>
          setVariantRenameDialog({ id: variant.id, label: variant.label })
        }
        variants={scenarios.variants}
      />
      <ScenarioActionGroups
        hasActiveSavedScenario={Boolean(scenarios.activeSavedScenario)}
        hasScenarioHash={hasScenarioHash}
        hasUnsavedChanges={scenarios.hasUnsavedChanges}
        scenarioReadiness={scenarioReadiness}
        storageAvailable={scenarios.storageAvailable}
        onCreateVariant={() => {
          captureScenarioAction(
            calculator,
            ANALYTICS_PUBLIC_ACTIONS.calculatorVariantCreated,
          );
          scenarios.duplicateCurrentScenario();
        }}
        onOpenDrawer={() => {
          captureScenarioAction(
            calculator,
            ANALYTICS_PUBLIC_ACTIONS.calculatorScenariosOpened,
          );
          scenarios.refreshSavedScenarios();
          setDrawerOpen(true);
        }}
        onRemoveHash={removeHashFromUrl}
        onSave={saveScenario}
        onSaveCopy={saveScenarioCopy}
        onShareData={() => {
          captureScenarioAction(
            calculator,
            ANALYTICS_PUBLIC_ACTIONS.calculatorScenarioDataShareStarted,
          );
          setShareDataDialogOpen(true);
        }}
        onShareEmpty={shareEmptyCalculator}
        onUpdate={() => {
          scenarios.updateCurrentScenario();
          captureScenarioAction(
            calculator,
            ANALYTICS_PUBLIC_ACTIONS.calculatorScenarioSaved,
          );
        }}
      />
      {scenarios.message ? (
        <p
          aria-live="polite"
          className="mt-4 text-sm leading-6 text-muted-foreground"
        >
          {scenarios.message}
        </p>
      ) : null}
      <SavedScenariosDrawer
        calculator={calculator}
        onDelete={scenarios.deleteSavedScenario}
        onDeleteAll={scenarios.deleteAllSavedScenarios}
        onDuplicate={duplicateSavedScenario}
        onOpen={openSavedScenario}
        onOpenChange={setDrawerOpen}
        onRename={scenarios.renameSavedScenario}
        open={drawerOpen}
        scenarios={scenarios.savedScenarios}
        storageAvailable={scenarios.storageAvailable}
      />
      <ScenarioDialogs
        defaultName={defaultName}
        nameDialog={nameDialog}
        shareDataDialogOpen={shareDataDialogOpen}
        variantRenameDialog={variantRenameDialog}
        onCloseNameDialog={() => setNameDialog(null)}
        onCloseVariantRenameDialog={() => setVariantRenameDialog(null)}
        onConfirmShareData={copyScenarioShareUrl}
        onRenameVariant={scenarios.renameVariant}
        onSetShareDataDialogOpen={setShareDataDialogOpen}
        onSubmitScenarioName={submitScenarioName}
        onValidationError={scenarios.setMessage}
      />
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        {sameCalculatorSavedScenarios.length} scénario
        {sameCalculatorSavedScenarios.length > 1 ? 's' : ''} enregistré
        {sameCalculatorSavedScenarios.length > 1 ? 's' : ''} pour ce
        calculateur.
      </p>
    </Card>
  );
}

function ScenarioActionGroups({
  hasActiveSavedScenario,
  hasScenarioHash,
  hasUnsavedChanges,
  onCreateVariant,
  onOpenDrawer,
  onRemoveHash,
  onSave,
  onSaveCopy,
  onShareData,
  onShareEmpty,
  onUpdate,
  scenarioReadiness,
  storageAvailable,
}: {
  hasActiveSavedScenario: boolean;
  hasScenarioHash: boolean;
  hasUnsavedChanges: boolean;
  onCreateVariant: () => void;
  onOpenDrawer: () => void;
  onRemoveHash: () => void;
  onSave: () => void;
  onSaveCopy: () => void;
  onShareData: () => void;
  onShareEmpty: () => void;
  onUpdate: () => void;
  scenarioReadiness: ScenarioReadiness;
  storageAvailable: boolean;
}) {
  return (
    <div className="mt-5 grid gap-4">
      <ScenarioSaveAction
        hasActiveSavedScenario={hasActiveSavedScenario}
        hasUnsavedChanges={hasUnsavedChanges}
        scenarioReadiness={scenarioReadiness}
        storageAvailable={storageAvailable}
        onSave={onSave}
        onUpdate={onUpdate}
      />
      <div className="grid gap-3 lg:grid-cols-3">
        <ScenarioActionGroup title="Copies">
          <ScenarioActionWithTooltip
            disabled={!scenarioReadiness.canPersist}
            tooltip={SCENARIO_INCOMPLETE_ACTION_HINT}
          >
            <Button
              type="button"
              variant="secondary"
              className={SCENARIO_ACTION_BUTTON_CLASS}
              disabled={!storageAvailable || !scenarioReadiness.canPersist}
              onClick={onSaveCopy}
            >
              <CopyPlus aria-hidden="true" /> Enregistrer une copie
            </Button>
          </ScenarioActionWithTooltip>
          <Button
            type="button"
            variant="secondary"
            className={SCENARIO_ACTION_BUTTON_CLASS}
            onClick={onCreateVariant}
          >
            <GitCompareArrows aria-hidden="true" /> Comparer deux hypothèses
          </Button>
        </ScenarioActionGroup>
        <ScenarioActionGroup title="Partage">
          <Button
            type="button"
            variant="secondary"
            className={SCENARIO_ACTION_BUTTON_CLASS}
            onClick={onShareEmpty}
          >
            <Share2 aria-hidden="true" /> Partager le calculateur vide
          </Button>
          <ScenarioActionWithTooltip
            disabled={!scenarioReadiness.canPersist}
            tooltip={SCENARIO_INCOMPLETE_ACTION_HINT}
          >
            <Button
              type="button"
              variant="secondary"
              className={SCENARIO_ACTION_BUTTON_CLASS}
              disabled={!scenarioReadiness.canPersist}
              onClick={onShareData}
            >
              <Share2 aria-hidden="true" /> Partager ce scénario avec ses
              données
            </Button>
          </ScenarioActionWithTooltip>
        </ScenarioActionGroup>
        <ScenarioActionGroup title="Scénarios">
          {hasScenarioHash ? (
            <Button
              type="button"
              variant="secondary"
              className={SCENARIO_ACTION_BUTTON_CLASS}
              onClick={onRemoveHash}
            >
              <Link2Off aria-hidden="true" /> Retirer les données du lien
            </Button>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            className={SCENARIO_ACTION_BUTTON_CLASS}
            onClick={onOpenDrawer}
          >
            <FolderOpen aria-hidden="true" /> Ouvrir mes scénarios
          </Button>
        </ScenarioActionGroup>
      </div>
      {!scenarioReadiness.canPersist ? (
        <p className="text-sm leading-6 text-muted-foreground lg:hidden">
          {SCENARIO_INCOMPLETE_ACTION_HINT}
        </p>
      ) : null}
    </div>
  );
}

function ScenarioActionWithTooltip({
  children,
  disabled,
  tooltip,
}: {
  children: ReactNode;
  disabled: boolean;
  tooltip: string;
}) {
  if (!disabled) {
    return children;
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            aria-label={tooltip}
            className="inline-flex w-fit max-w-full cursor-not-allowed justify-self-start"
            tabIndex={0}
          />
        }
      >
        <span className="pointer-events-none inline-flex max-w-full">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-[18rem] text-center">
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
}

function ScenarioActionGroup({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <div className="grid content-start gap-2 rounded-xl border border-border bg-background/45 p-3 dark:bg-background/35">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </p>
      {children}
    </div>
  );
}

function ScenarioDialogs({
  defaultName,
  nameDialog,
  onCloseNameDialog,
  onCloseVariantRenameDialog,
  onConfirmShareData,
  onRenameVariant,
  onSetShareDataDialogOpen,
  onSubmitScenarioName,
  onValidationError,
  shareDataDialogOpen,
  variantRenameDialog,
}: {
  defaultName: string;
  nameDialog: ScenarioNameDialogState;
  onCloseNameDialog: () => void;
  onCloseVariantRenameDialog: () => void;
  onConfirmShareData: () => void;
  onRenameVariant: (variantId: string, label: string) => void;
  onSetShareDataDialogOpen: (open: boolean) => void;
  onSubmitScenarioName: (name: string) => void;
  onValidationError: (message: string) => void;
  shareDataDialogOpen: boolean;
  variantRenameDialog: VariantRenameDialogState;
}) {
  return (
    <>
      <ScenarioNameDialog
        key={nameDialog?.defaultName ?? 'scenario-name-dialog'}
        defaultName={nameDialog?.defaultName ?? defaultName}
        open={nameDialog !== null}
        title={getScenarioNameDialogTitle(nameDialog)}
        onOpenChange={(open) => {
          if (!open) {
            onCloseNameDialog();
          }
        }}
        onSubmit={onSubmitScenarioName}
        onValidationError={onValidationError}
      />
      <ShareScenarioDataDialog
        open={shareDataDialogOpen}
        onConfirm={onConfirmShareData}
        onOpenChange={onSetShareDataDialogOpen}
      />
      <VariantRenameDialog
        key={variantRenameDialog?.id ?? 'variant-rename-dialog'}
        defaultName={variantRenameDialog?.label ?? ''}
        open={variantRenameDialog !== null}
        onOpenChange={(open) => {
          if (!open) {
            onCloseVariantRenameDialog();
          }
        }}
        onSubmit={(name) => {
          if (variantRenameDialog) {
            onRenameVariant(variantRenameDialog.id, name);
          }
          onCloseVariantRenameDialog();
        }}
        onValidationError={onValidationError}
      />
    </>
  );
}

function getScenarioNameDialogTitle(nameDialog: ScenarioNameDialogState) {
  return nameDialog?.mode === 'copy'
    ? 'Enregistrer une copie'
    : 'Enregistrer ce scénario';
}

function ScenarioNameDialog({
  defaultName,
  onOpenChange,
  onSubmit,
  onValidationError,
  open,
  title,
}: {
  defaultName: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (name: string) => void;
  onValidationError: (message: string) => void;
  open: boolean;
  title: string;
}) {
  const [name, setName] = useState(defaultName);

  function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedName = normalizeScenarioName(name);

    if (!normalizedName) {
      onValidationError(
        'Le nom du scénario doit contenir au moins un caractère.',
      );
      return;
    }

    onSubmit(normalizedName);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submitName}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-white">
              {title}
            </DialogTitle>
            <DialogDescription className="text-sm leading-6 text-muted-foreground">
              Donnez un nom local à ce scénario. Le nom reste dans ce navigateur
              et n’est jamais inclus dans les liens partagés.
            </DialogDescription>
          </DialogHeader>
          <label className="mt-5 grid gap-1.5 text-sm font-medium text-white">
            Nom du scénario
            <Input
              autoFocus
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <DialogFooter className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className={DIALOG_CANCEL_BUTTON_CLASS}
              onClick={() => onOpenChange(false)}
            >
              Annuler
            </Button>
            <Button type="submit" className={DIALOG_PRIMARY_BUTTON_CLASS}>
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ShareScenarioDataDialog({
  onConfirm,
  onOpenChange,
  open,
}: {
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg font-semibold text-white">
            Inclure les données du scénario dans le lien ?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
            Le lien contiendra les montants, dates et flux saisis. Ces données
            seront encodées, mais pas chiffrées. Toute personne disposant du
            lien pourra les consulter.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
          <Button type="button" onClick={onConfirm}>
            <Copy aria-hidden="true" />
            Copier le lien prérempli
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function VariantRenameDialog({
  defaultName,
  onOpenChange,
  onSubmit,
  onValidationError,
  open,
}: {
  defaultName: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (name: string) => void;
  onValidationError: (message: string) => void;
  open: boolean;
}) {
  const [name, setName] = useState(defaultName);

  function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedName = normalizeScenarioName(name);

    if (!normalizedName) {
      onValidationError(
        'Le nom de l’hypothèse doit contenir au moins un caractère.',
      );
      return;
    }

    onSubmit(normalizedName);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submitName}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-white">
              Renommer l’hypothèse
            </DialogTitle>
            <DialogDescription className="text-sm leading-6 text-muted-foreground">
              Ce nom sert uniquement à comparer deux hypothèses dans cet onglet.
              Il n’est pas enregistré tant que vous ne sauvegardez pas le
              scénario.
            </DialogDescription>
          </DialogHeader>
          <label className="mt-5 grid gap-1.5 text-sm font-medium text-white">
            Nom de l’hypothèse
            <Input
              autoFocus
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <DialogFooter className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className={DIALOG_CANCEL_BUTTON_CLASS}
              onClick={() => onOpenChange(false)}
            >
              Annuler
            </Button>
            <Button type="submit" className={DIALOG_PRIMARY_BUTTON_CLASS}>
              Renommer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ScenarioStatusCard({
  readiness,
  sourceLabel,
  storageAvailable,
}: {
  readiness: ScenarioReadiness;
  sourceLabel: string;
  storageAvailable: boolean;
}) {
  return (
    <div className="mt-4 rounded-xl border border-border bg-background/65 px-4 py-3 text-sm leading-6 text-muted-foreground dark:bg-background/45">
      <p className="font-medium text-foreground dark:text-white">
        {getScenarioStatusTitle(sourceLabel)}
      </p>
      <p className="mt-1">{getScenarioStatusDescription(sourceLabel)}</p>
      {!storageAvailable ? (
        <p>Le stockage local n’est pas disponible dans ce navigateur.</p>
      ) : null}
      {!readiness.canPersist ? (
        <div className="mt-3 rounded-lg border border-border bg-app-fill px-3 py-2 text-sm leading-6 text-muted-foreground">
          <p className="font-medium text-foreground dark:text-white">
            Complétez les champs requis pour enregistrer ce calcul.
          </p>
          <p className="mt-1">{readiness.description}</p>
        </div>
      ) : null}
    </div>
  );
}

function ScenarioConflictCard({
  conflict,
  onKeepCurrent,
  onReload,
  onSaveCopy,
}: {
  conflict: boolean;
  onKeepCurrent: () => void;
  onReload: () => void;
  onSaveCopy: () => void;
}) {
  if (!conflict) {
    return null;
  }

  return (
    <div className="mt-4 rounded-xl border border-app-divider-accent-soft bg-app-accent-muted px-4 py-3 text-sm leading-6 text-zinc-100">
      <p>Ce scénario a été modifié dans un autre onglet.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={onReload}>
          Recharger la version enregistrée
        </Button>
        <Button type="button" variant="secondary" onClick={onKeepCurrent}>
          Conserver la version actuelle
        </Button>
        <Button type="button" variant="secondary" onClick={onSaveCopy}>
          Enregistrer une copie
        </Button>
      </div>
    </div>
  );
}

function ScenarioVariantsCard({
  activeVariantId,
  comparison,
  getResultSummary,
  onOpenVariant,
  onRemoveVariant,
  onRenameVariant,
  onScenarioApplied,
  variants,
}: {
  activeVariantId: string | null;
  comparison: string | null;
  getResultSummary: (input: CalculatorScenarioInput) => ScenarioResultSummary;
  onOpenVariant: (variant: {
    id: string;
    input: CalculatorScenarioInput;
    label: string;
    source: CalculatorScenarioSource;
  }) => void;
  onRemoveVariant: (variantId: string) => void;
  onRenameVariant: (variant: {
    id: string;
    input: CalculatorScenarioInput;
    label: string;
    source: CalculatorScenarioSource;
  }) => void;
  onScenarioApplied: (label: string) => void;
  variants: readonly {
    id: string;
    input: CalculatorScenarioInput;
    label: string;
    source: CalculatorScenarioSource;
  }[];
}) {
  if (variants.length === 0) {
    return null;
  }

  return (
    <div className="mt-5 rounded-xl border border-border bg-background/65 px-4 py-4 dark:bg-background/45">
      <p className="font-semibold text-foreground dark:text-white">
        Comparer deux hypothèses
      </p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Choisissez une hypothèse à reprendre dans le formulaire, puis modifiez
        les champs si besoin.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {variants.map((variant, index) => {
          const result = getResultSummary(variant.input);

          return (
            <div
              key={variant.id}
              className={`grid gap-4 rounded-xl border bg-background/60 p-4 ${
                activeVariantId === variant.id
                  ? 'border-app-divider-accent-soft'
                  : 'border-border'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent">
                  Hypothèse {index + 1}
                </p>
                <p className="truncate font-medium text-foreground dark:text-white">
                  {variant.label}
                </p>
                <dl className="mt-3 grid gap-1 text-sm leading-6">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Résultat</dt>
                    <dd className="font-mono font-semibold text-foreground dark:text-white">
                      {result.label}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Statut</dt>
                    <dd className="text-right text-muted-foreground">
                      {result.status}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="border-border bg-transparent text-foreground hover:bg-foreground/5 dark:bg-transparent dark:text-white dark:hover:bg-white/[0.06]"
                  onClick={() => {
                    onOpenVariant(variant);
                    window.setTimeout(
                      () => onScenarioApplied(variant.label),
                      0,
                    );
                  }}
                >
                  Reprendre dans le formulaire
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="border-border bg-transparent text-foreground hover:bg-foreground/5 dark:bg-transparent dark:text-white dark:hover:bg-white/[0.06]"
                  onClick={() => onRenameVariant(variant)}
                >
                  <Pencil aria-hidden="true" /> Renommer
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  aria-label={`Supprimer l’hypothèse ${variant.label}`}
                  onClick={() => onRemoveVariant(variant.id)}
                >
                  <Trash2 aria-hidden="true" /> Supprimer
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      {comparison ? (
        <div className="mt-4 text-sm leading-6 text-muted-foreground">
          <p className="font-medium text-foreground dark:text-white">
            Comparaison A/B
          </p>
          <p>{comparison}</p>
        </div>
      ) : null}
    </div>
  );
}

function ScenarioSaveAction({
  hasActiveSavedScenario,
  hasUnsavedChanges,
  onSave,
  onUpdate,
  scenarioReadiness,
  storageAvailable,
}: {
  hasActiveSavedScenario: boolean;
  hasUnsavedChanges: boolean;
  onSave: () => void;
  onUpdate: () => void;
  scenarioReadiness: ScenarioReadiness;
  storageAvailable: boolean;
}) {
  const saveDisabled = !storageAvailable || !scenarioReadiness.canPersist;

  return (
    <div className="grid gap-2 sm:max-w-sm">
      {hasActiveSavedScenario ? (
        <>
          <Button
            type="button"
            variant="secondary"
            className={SCENARIO_PRIMARY_ACTION_BUTTON_CLASS}
            disabled={!hasUnsavedChanges || !scenarioReadiness.canPersist}
            onClick={onUpdate}
          >
            <Save aria-hidden="true" /> Mettre à jour l’enregistrement
          </Button>
          {!scenarioReadiness.canPersist ? (
            <p className="text-xs leading-5 text-muted-foreground">
              {scenarioReadiness.description}
            </p>
          ) : null}
          {!hasUnsavedChanges ? (
            <p className="text-xs leading-5 text-muted-foreground">
              Ce scénario est déjà enregistré. Modifiez un champ pour pouvoir le
              mettre à jour.
            </p>
          ) : null}
        </>
      ) : (
        <ScenarioActionWithTooltip
          disabled={!scenarioReadiness.canPersist}
          tooltip={SCENARIO_INCOMPLETE_ACTION_HINT}
        >
          <Button
            type="button"
            variant="secondary"
            className={SCENARIO_PRIMARY_ACTION_BUTTON_CLASS}
            disabled={saveDisabled}
            onClick={onSave}
          >
            <Save aria-hidden="true" /> Enregistrer sur cet appareil
          </Button>
        </ScenarioActionWithTooltip>
      )}
    </div>
  );
}

type ScenarioReadiness = {
  canPersist: boolean;
  description: string;
};

function getScenarioReadiness(
  calculator: CalculatorScenarioKind,
  input: CalculatorScenarioInput,
): ScenarioReadiness {
  const validation = sharedScenarioPayloadSchema.safeParse({
    calculator,
    input,
    version: CALCULATOR_SCENARIO_VERSION,
  });

  if (validation.success) {
    return {
      canPersist: true,
      description:
        'Ce calcul peut être enregistré ou partagé avec ses données.',
    };
  }

  return {
    canPersist: false,
    description: getScenarioReadinessDescription(calculator),
  };
}

function getScenarioReadinessDescription(calculator: CalculatorScenarioKind) {
  if (
    calculator === 'portfolio-performance' ||
    calculator === 'modified-dietz'
  ) {
    return 'Renseignez les dates de début et de fin, les valeurs de départ et d’arrivée, puis des flux valides si vous en ajoutez.';
  }

  if (calculator === 'xirr') {
    return 'Renseignez des flux datés valides, avec un type et un montant pour chaque ligne.';
  }

  return 'Renseignez la date et la valeur de départ, puis les étapes TWR complètes.';
}

function getScenarioStatusTitle(sourceLabel: string) {
  if (sourceLabel === 'Scénario de session') {
    return 'Calcul non enregistré';
  }

  return sourceLabel;
}

function getScenarioStatusDescription(sourceLabel: string) {
  if (sourceLabel === 'Scénario de session') {
    return 'Ce calcul reste dans cet onglet. Enregistrez-le si vous voulez le retrouver plus tard sur cet appareil.';
  }

  if (sourceLabel === 'Scénario chargé depuis un lien') {
    return 'Les données viennent du lien prérempli. Elles ne sont pas enregistrées automatiquement sur cet appareil.';
  }

  if (sourceLabel === 'Scénario partagé modifié — non enregistré') {
    return 'Vous avez modifié les données reçues par lien. Le lien affiché n’est pas réécrit automatiquement.';
  }

  if (sourceLabel === 'Modifications non enregistrées') {
    return 'Le calcul affiché diffère de la version enregistrée sur cet appareil.';
  }

  if (sourceLabel === 'Enregistré sur cet appareil') {
    return 'Ce scénario est disponible dans ce navigateur, sur cet appareil.';
  }

  return 'Ce statut indique où se trouve le scénario actuellement affiché.';
}

function getScenarioComparison(input: {
  getResultSummary: (input: CalculatorScenarioInput) => ScenarioResultSummary;
  variants: readonly { input: CalculatorScenarioInput; label: string }[];
}) {
  const firstVariant = input.variants[0];
  const secondVariant = input.variants[1];

  if (!firstVariant || !secondVariant) {
    return null;
  }

  const firstResult = input.getResultSummary(firstVariant.input);
  const secondResult = input.getResultSummary(secondVariant.input);

  if (firstResult.value === null || secondResult.value === null) {
    return `Comparaison non disponible : ${firstVariant.label} (${firstResult.status}) · ${secondVariant.label} (${secondResult.status}).`;
  }

  const gapInPercentagePoints = (secondResult.value - firstResult.value) * 100;
  const formattedGap = new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    signDisplay: 'always',
  }).format(gapInPercentagePoints);

  return `${firstVariant.label} : ${firstResult.label} · ${secondVariant.label} : ${secondResult.label} · écart : ${formattedGap} points de pourcentage. Les différences principales se lisent dans les champs propres à chaque hypothèse.`;
}
