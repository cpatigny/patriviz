'use client';

/**
 * @fileoverview Drawer listing calculator scenarios saved in this browser.
 */

import { Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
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
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';

import {
  type CalculatorScenarioEnvelope,
  type CalculatorScenarioKind,
} from './scenario-types';
import { normalizeScenarioName } from './scenario-utils';

const DIALOG_CANCEL_BUTTON_CLASS =
  'h-11 rounded-xl border-border bg-transparent px-4 text-sm font-medium text-zinc-200 hover:border-app-border-hover hover:bg-muted hover:text-white focus-visible:ring-white/20';
const DIALOG_PRIMARY_BUTTON_CLASS = 'h-11 rounded-xl px-4 text-sm font-medium';

type SavedScenariosDrawerProps = {
  calculator: CalculatorScenarioKind;
  onDelete: (scenario: CalculatorScenarioEnvelope) => void;
  onDeleteAll: () => void;
  onDuplicate: (scenario: CalculatorScenarioEnvelope) => void;
  onOpen: (scenario: CalculatorScenarioEnvelope) => void;
  onOpenChange: (open: boolean) => void;
  onRename: (scenario: CalculatorScenarioEnvelope, name: string) => void;
  open: boolean;
  scenarios: readonly CalculatorScenarioEnvelope[];
  storageAvailable: boolean;
};

/**
 * Shows the local scenarios saved for all calculators.
 *
 * @param props Drawer props.
 * @returns Saved scenarios drawer.
 */
export function SavedScenariosDrawer({
  calculator,
  onDelete,
  onDeleteAll,
  onDuplicate,
  onOpen,
  onOpenChange,
  onRename,
  open,
  scenarios,
  storageAvailable,
}: SavedScenariosDrawerProps) {
  const [scenarioToRename, setScenarioToRename] =
    useState<CalculatorScenarioEnvelope | null>(null);
  const [scenarioToDelete, setScenarioToDelete] =
    useState<CalculatorScenarioEnvelope | null>(null);
  const [deleteAllRequested, setDeleteAllRequested] = useState(false);

  return (
    <>
      <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="w-full max-w-[min(100vw,42rem)] overflow-hidden border-border bg-card text-card-foreground sm:max-w-[42rem]">
          <DrawerHeader className="border-b border-border/70 px-5 py-5 text-left">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-3">
                <DrawerTitle className="text-2xl font-semibold tracking-tight text-zinc-100">
                  Mes scénarios
                </DrawerTitle>
                <DrawerDescription className="leading-6 text-muted-foreground">
                  Ces scénarios sont stockés uniquement dans ce navigateur. Ils
                  sont associés à votre profil, mais une autre personne
                  utilisant ce navigateur peut accéder au stockage local.
                </DrawerDescription>
              </div>
              <DrawerClose
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-app-fill text-muted-foreground transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                aria-label="Fermer mes scénarios"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </DrawerClose>
            </div>
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            {!storageAvailable ? (
              <p className="rounded-xl border border-border bg-background/45 px-4 py-3 text-sm leading-6 text-muted-foreground">
                Le stockage local n’est pas disponible dans ce navigateur.
              </p>
            ) : null}
            {scenarios.length === 0 ? (
              <p className="rounded-xl border border-border bg-background/45 px-4 py-3 text-sm leading-6 text-muted-foreground">
                Aucun scénario enregistré sur cet appareil.
              </p>
            ) : (
              <div className="grid gap-3">
                {scenarios.map((scenario) => (
                  <article
                    key={scenario.id}
                    className="rounded-xl border border-border bg-background/45 px-4 py-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-foreground dark:text-white">
                          {scenario.name}
                        </h3>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          {getCalculatorLabel(scenario.calculator)} · Modifié le{' '}
                          {new Date(scenario.updatedAt).toLocaleDateString(
                            'fr-FR',
                          )}
                        </p>
                      </div>
                      {scenario.calculator !== calculator ? (
                        <span className="rounded-full border border-border px-2 py-1 text-xs text-muted-foreground">
                          Autre calculateur
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={scenario.calculator !== calculator}
                        onClick={() => onOpen(scenario)}
                      >
                        Charger ce scénario
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={scenario.calculator !== calculator}
                        onClick={() => onDuplicate(scenario)}
                      >
                        Dupliquer
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setScenarioToRename(scenario)}
                      >
                        Renommer
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                          event.stopPropagation();
                          setScenarioToDelete(scenario);
                        }}
                      >
                        <Trash2 aria-hidden="true" /> Supprimer
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {scenarios.length > 0 ? (
              <div className="mt-5 border-t border-border pt-5">
                <Button
                  type="button"
                  variant="destructive"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    setDeleteAllRequested(true);
                  }}
                >
                  Supprimer tous les scénarios
                </Button>
              </div>
            ) : null}
          </div>
        </DrawerContent>
      </Drawer>
      <RenameScenarioDialog
        key={scenarioToRename?.id ?? 'rename-scenario-dialog'}
        scenario={scenarioToRename}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setScenarioToRename(null);
          }
        }}
        onRename={(scenario, name) => {
          onRename(scenario, name);
          setScenarioToRename(null);
        }}
      />
      <DeleteScenarioDialog
        scenario={scenarioToDelete}
        onConfirm={(scenario) => {
          onDelete(scenario);
          setScenarioToDelete(null);
          onOpenChange(false);
        }}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setScenarioToDelete(null);
          }
        }}
      />
      <DeleteAllScenariosDialog
        count={scenarios.length}
        open={deleteAllRequested}
        onConfirm={() => {
          onDeleteAll();
          setDeleteAllRequested(false);
          onOpenChange(false);
        }}
        onOpenChange={setDeleteAllRequested}
      />
    </>
  );
}

function RenameScenarioDialog({
  onOpenChange,
  onRename,
  scenario,
}: {
  onOpenChange: (open: boolean) => void;
  onRename: (scenario: CalculatorScenarioEnvelope, name: string) => void;
  scenario: CalculatorScenarioEnvelope | null;
}) {
  const [name, setName] = useState(scenario?.name ?? '');
  const [error, setError] = useState<string | null>(null);

  if (!scenario) {
    return null;
  }
  const currentScenario = scenario;

  function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedName = normalizeScenarioName(name);

    if (!normalizedName) {
      setError('Le nom doit contenir au moins un caractère.');
      return;
    }

    onRename(currentScenario, normalizedName);
  }

  return (
    <Dialog key={currentScenario.id} open onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submitRename}>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-white">
              Renommer le scénario
            </DialogTitle>
            <DialogDescription className="text-sm leading-6 text-muted-foreground">
              Le nom reste local à ce navigateur et n’est pas utilisé dans les
              calculs.
            </DialogDescription>
          </DialogHeader>
          <label className="mt-5 grid gap-1.5 text-sm font-medium text-white">
            Nom du scénario
            <Input
              autoFocus
              maxLength={80}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
            />
          </label>
          {error ? (
            <p className="mt-2 text-sm text-destructive">{error}</p>
          ) : null}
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

function DeleteScenarioDialog({
  onConfirm,
  onOpenChange,
  scenario,
}: {
  onConfirm: (scenario: CalculatorScenarioEnvelope) => void;
  onOpenChange: (open: boolean) => void;
  scenario: CalculatorScenarioEnvelope | null;
}) {
  return (
    <AlertDialog open={scenario !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg font-semibold text-white">
            Supprimer ce scénario ?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
            Le scénario « {scenario?.name} » sera supprimé de ce navigateur.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
          <Button
            type="button"
            variant="destructive"
            disabled={!scenario}
            onClick={() => scenario && onConfirm(scenario)}
          >
            Supprimer
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteAllScenariosDialog({
  count,
  onConfirm,
  onOpenChange,
  open,
}: {
  count: number;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg font-semibold text-white">
            Supprimer les {count} scénarios enregistrés sur cet appareil ?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
            Cette action ne supprime pas les hypothèses de comparaison ni un
            scénario chargé depuis un lien.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
          <Button type="button" variant="destructive" onClick={onConfirm}>
            Supprimer
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function getCalculatorLabel(calculator: CalculatorScenarioKind) {
  if (calculator === 'portfolio-performance') {
    return 'Performance portefeuille';
  }

  if (calculator === 'modified-dietz') {
    return 'Modified Dietz';
  }

  if (calculator === 'xirr') {
    return 'TRI/XIRR';
  }

  return 'TWR';
}
