'use client';

/**
 * @fileoverview Public calculator scenario action bar.
 */

import { Copy, FolderOpen, Link2Off, Save, Share2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';

import { SavedScenariosDrawer } from './saved-scenarios-drawer';
import {
  buildScenarioShareUrl,
  getCanonicalCalculatorUrl,
} from './scenario-serialization';
import {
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
  onApplyInput: (input: CalculatorScenarioInput) => void;
};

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
  onApplyInput,
}: CalculatorScenarioActionsProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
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

  function promptScenarioName(fallbackName: string) {
    const name = window.prompt('Nom du scénario', fallbackName);

    if (name === null) {
      return null;
    }

    const normalizedName = normalizeScenarioName(name);

    if (!normalizedName) {
      scenarios.setMessage(
        'Le nom du scénario doit contenir au moins un caractère.',
      );
      return null;
    }

    return normalizedName;
  }

  async function copyText(value: string) {
    await navigator.clipboard?.writeText(value);
  }

  async function shareEmptyCalculator() {
    await copyText(getCanonicalCalculatorUrl(window.location));
    scenarios.setMessage('Lien du calculateur vide copié.');
  }

  async function shareScenarioWithData() {
    const confirmed = window.confirm(
      'Inclure les données du scénario dans le lien ?\n\nLe lien contiendra les montants, dates et flux saisis. Ces données seront encodées, mais pas chiffrées. Toute personne disposant du lien pourra les consulter.',
    );

    if (!confirmed) {
      return;
    }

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
    scenarios.setMessage('Lien prérempli copié.');
  }

  function saveScenario() {
    const name = promptScenarioName(defaultName);

    if (name) {
      scenarios.saveCurrentScenario(name);
    }
  }

  function saveScenarioCopy() {
    const name = promptScenarioName(`${defaultName} — copie`);

    if (name) {
      scenarios.saveCurrentScenario(name);
    }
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

  return (
    <Card className="px-5 py-5">
      <CardTitle size="lg">Scénarios locaux</CardTitle>
      <CardDescription className="mt-3">
        Vous pouvez enregistrer vos calculs dans ce navigateur, créer des
        variantes ou partager un lien prérempli. Aucune donnée n’est envoyée à
        Patriviz.
      </CardDescription>
      <div className="mt-4 rounded-xl border border-border bg-background/45 px-4 py-3 text-sm leading-6 text-muted-foreground">
        <p className="font-medium text-foreground dark:text-white">
          {scenarios.sourceLabel}
        </p>
        {!scenarios.storageAvailable ? (
          <p>Le stockage local n’est pas disponible dans ce navigateur.</p>
        ) : null}
      </div>
      {scenarios.conflict ? (
        <div className="mt-4 rounded-xl border border-app-divider-accent-soft bg-app-accent-muted px-4 py-3 text-sm leading-6 text-zinc-100">
          <p>Ce scénario a été modifié dans un autre onglet.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={scenarios.reloadConflictingSavedScenario}
            >
              Recharger la version enregistrée
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => scenarios.setConflict(null)}
            >
              Conserver la version actuelle
            </Button>
            <Button type="button" variant="outline" onClick={saveScenarioCopy}>
              Enregistrer une copie
            </Button>
          </div>
        </div>
      ) : null}
      {scenarios.variants.length > 0 ? (
        <div className="mt-5 rounded-xl border border-border bg-background/45 px-4 py-4">
          <p className="font-semibold text-foreground dark:text-white">
            Variantes de session
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {scenarios.variants.map((variant) => (
              <Button
                key={variant.id}
                type="button"
                variant={
                  variant.id === scenarios.activeVariantId
                    ? 'secondary'
                    : 'outline'
                }
                onClick={() => scenarios.openVariant(variant)}
              >
                {variant.label}
              </Button>
            ))}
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
      ) : null}
      <div className="mt-5 flex flex-wrap gap-3">
        {scenarios.activeSavedScenario ? (
          <Button
            type="button"
            variant="secondary"
            disabled={!scenarios.hasUnsavedChanges}
            onClick={scenarios.updateCurrentScenario}
          >
            <Save aria-hidden="true" /> Mettre à jour l’enregistrement
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            disabled={!scenarios.storageAvailable}
            onClick={saveScenario}
          >
            <Save aria-hidden="true" /> Enregistrer sur cet appareil
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={!scenarios.storageAvailable}
          onClick={saveScenarioCopy}
        >
          Enregistrer une copie
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={scenarios.duplicateCurrentScenario}
        >
          <Copy aria-hidden="true" /> Dupliquer ce scénario
        </Button>
        <Button type="button" variant="outline" onClick={shareEmptyCalculator}>
          <Share2 aria-hidden="true" /> Partager le calculateur vide
        </Button>
        <Button type="button" variant="outline" onClick={shareScenarioWithData}>
          <Share2 aria-hidden="true" /> Partager ce scénario avec ses données
        </Button>
        {hasScenarioHash ? (
          <Button type="button" variant="outline" onClick={removeHashFromUrl}>
            <Link2Off aria-hidden="true" /> Retirer les données du lien
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            scenarios.refreshSavedScenarios();
            setDrawerOpen(true);
          }}
        >
          <FolderOpen aria-hidden="true" /> Ouvrir mes scénarios
        </Button>
      </div>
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
        onOpen={scenarios.openSavedScenario}
        onOpenChange={setDrawerOpen}
        onRename={scenarios.renameSavedScenario}
        open={drawerOpen}
        scenarios={scenarios.savedScenarios}
        storageAvailable={scenarios.storageAvailable}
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

  return `${firstVariant.label} : ${firstResult.label} · ${secondVariant.label} : ${secondResult.label} · écart : ${formattedGap} points de pourcentage. Les différences principales se lisent dans les entrées propres à chaque variante.`;
}
