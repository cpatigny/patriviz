'use client';

/**
 * @fileoverview Drawer listing calculator scenarios saved in this browser.
 */

import { Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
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
  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="w-full max-w-[min(100vw,42rem)] overflow-hidden border-border bg-card text-card-foreground sm:max-w-[42rem]">
        <DrawerHeader className="border-b border-border/70 px-5 py-5 text-left">
          <DrawerTitle className="text-2xl font-semibold tracking-tight text-zinc-100">
            Mes scénarios
          </DrawerTitle>
          <DrawerDescription className="leading-6 text-muted-foreground">
            Ces scénarios sont stockés uniquement dans ce navigateur. Toute
            personne ayant accès à ce navigateur et à cette session peut
            potentiellement les consulter.
          </DrawerDescription>
          <DrawerClose className="sr-only">Fermer</DrawerClose>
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
                      Ouvrir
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
                      onClick={() => {
                        const nextName = window.prompt(
                          'Renommer le scénario',
                          scenario.name,
                        );

                        if (nextName !== null) {
                          onRename(scenario, nextName);
                        }
                      }}
                    >
                      Renommer
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Supprimer le scénario « ${scenario.name} » ?`,
                          )
                        ) {
                          onDelete(scenario);
                        }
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
                onClick={() => {
                  if (
                    window.confirm(
                      `Supprimer les ${scenarios.length} scénarios enregistrés sur cet appareil ?`,
                    )
                  ) {
                    onDeleteAll();
                  }
                }}
              >
                Supprimer tous les scénarios
              </Button>
            </div>
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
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
