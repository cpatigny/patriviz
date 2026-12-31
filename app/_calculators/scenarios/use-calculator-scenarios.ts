'use client';

/**
 * @fileoverview Client-side state for calculator session and saved scenarios.
 */

import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { ScenarioOwner, scenarioStorageKey } from './scenario-owner';
import {
  readStoredScenarios,
  type ScenarioStorageReadResult,
  writeStoredScenarios,
} from './scenario-storage';
import {
  MAX_SAVED_SCENARIOS,
  MAX_SESSION_VARIANTS,
  type CalculatorScenarioEnvelope,
  type CalculatorScenarioInput,
  type CalculatorScenarioKind,
  type CalculatorScenarioSource,
} from './scenario-types';
import {
  createScenarioEnvelope,
  createScenarioId,
  normalizeScenarioInput,
  normalizeScenarioName,
} from './scenario-utils';

type ScenarioConflict = {
  scenario: CalculatorScenarioEnvelope;
};

type SessionVariant = {
  id: string;
  input: CalculatorScenarioInput;
  label: string;
  source: CalculatorScenarioSource;
};

type UseCalculatorScenariosInput = {
  calculator: CalculatorScenarioKind;
  currentInput: CalculatorScenarioInput;
  initialSource: CalculatorScenarioSource;
  onApplyInput: (input: CalculatorScenarioInput) => void;
};

type StorageStatus = ScenarioStorageReadResult['status'];

/**
 * Manages saved scenarios and non-persistent session variants.
 *
 * @param input Hook input.
 * @returns Scenario controls for calculator action UI.
 */
export function useCalculatorScenarios(input: UseCalculatorScenariosInput) {
  const [activeSavedScenario, setActiveSavedScenario] =
    useState<CalculatorScenarioEnvelope | null>(null);
  const [activeSource, setActiveSource] = useState<CalculatorScenarioSource>(
    input.initialSource,
  );
  const previousInitialSource = useRef(input.initialSource);
  const [sharedBaselineInput, setSharedBaselineInput] =
    useState<CalculatorScenarioInput | null>(() =>
      input.initialSource === 'shared' ? input.currentInput : null,
    );
  const [variants, setVariants] = useState<SessionVariant[]>([]);
  const [activeVariantId, setActiveVariantId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [conflict, setConflict] = useState<ScenarioConflict | null>(null);

  const {
    savedScenarios,
    storageStatus,
    refreshSavedScenarios,
    persistScenarios,
  } = useScenarioStorage(activeSavedScenario, setConflict, setMessage);
  const hasUnsavedChanges = useMemo(() => {
    if (activeSource === 'shared' && sharedBaselineInput) {
      return (
        normalizeScenarioInput(sharedBaselineInput) !==
        normalizeScenarioInput(input.currentInput)
      );
    }

    if (!activeSavedScenario) {
      return false;
    }

    return (
      normalizeScenarioInput(activeSavedScenario.input) !==
      normalizeScenarioInput(input.currentInput)
    );
  }, [
    activeSavedScenario,
    activeSource,
    input.currentInput,
    sharedBaselineInput,
  ]);

  const sourceLabel = getSourceLabel({
    activeSavedScenario,
    activeSource,
    hasUnsavedChanges,
  });

  useEffect(() => {
    if (previousInitialSource.current === input.initialSource) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      previousInitialSource.current = input.initialSource;
      setActiveSource(input.initialSource);

      if (input.initialSource === 'shared') {
        setActiveSavedScenario(null);
        setSharedBaselineInput(input.currentInput);
        return;
      }

      if (input.initialSource === 'session') {
        setSharedBaselineInput(null);
      }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [input.currentInput, input.initialSource]);

  const saveCurrentScenario = useCallback(
    (name: string) => {
      if (savedScenarios.length >= MAX_SAVED_SCENARIOS) {
        setMessage(
          'La limite de 20 scénarios enregistrés est atteinte. Supprimez un scénario avant d’en ajouter un autre.',
        );
        return;
      }

      const envelope = createScenarioEnvelope({
        calculator: input.calculator,
        name,
        scenarioInput: input.currentInput,
      });

      if (persistScenarios([envelope, ...savedScenarios])) {
        setActiveSavedScenario(envelope);
        setActiveSource('saved');
        setSharedBaselineInput(null);
        setMessage('Enregistré sur cet appareil.');
      }
    },
    [input.calculator, input.currentInput, persistScenarios, savedScenarios],
  );

  const duplicateSavedScenario = useCallback(
    (scenario: CalculatorScenarioEnvelope) => {
      if (scenario.calculator !== input.calculator) {
        setMessage('Ce scénario appartient à un autre calculateur.');
        return;
      }

      if (savedScenarios.length >= MAX_SAVED_SCENARIOS) {
        setMessage(
          'La limite de 20 scénarios enregistrés est atteinte. Supprimez un scénario avant d’en ajouter un autre.',
        );
        return;
      }

      const envelope = createScenarioEnvelope({
        calculator: scenario.calculator,
        name: `${scenario.name} — copie`,
        scenarioInput: scenario.input,
      });

      if (persistScenarios([envelope, ...savedScenarios])) {
        setMessage('Scénario dupliqué.');
      }
    },
    [input.calculator, persistScenarios, savedScenarios],
  );

  const updateCurrentScenario = useCallback(() => {
    if (!activeSavedScenario) {
      return;
    }

    const updatedScenario = {
      ...activeSavedScenario,
      input: input.currentInput,
      updatedAt: new Date().toISOString(),
    };
    const nextScenarios = savedScenarios.map((scenario) =>
      scenario.id === updatedScenario.id ? updatedScenario : scenario,
    );

    if (persistScenarios(nextScenarios)) {
      setActiveSavedScenario(updatedScenario);
      setMessage('Enregistrement mis à jour.');
    }
  }, [
    activeSavedScenario,
    input.currentInput,
    persistScenarios,
    savedScenarios,
  ]);

  const openSavedScenario = useCallback(
    (scenario: CalculatorScenarioEnvelope) => {
      if (scenario.calculator !== input.calculator) {
        setMessage('Ce scénario appartient à un autre calculateur.');
        return;
      }

      setActiveSavedScenario(scenario);
      setActiveSource('saved');
      setSharedBaselineInput(null);
      setActiveVariantId(null);
      input.onApplyInput(scenario.input);
      setMessage('Scénario ouvert.');
    },
    [input],
  );

  const renameSavedScenario = useCallback(
    (scenario: CalculatorScenarioEnvelope, name: string) => {
      const renamedScenario = {
        ...scenario,
        name: normalizeScenarioName(name),
        updatedAt: new Date().toISOString(),
      };

      if (!renamedScenario.name) {
        setMessage('Le nom du scénario doit contenir au moins un caractère.');
        return;
      }

      const nextScenarios = savedScenarios.map((currentScenario) =>
        currentScenario.id === scenario.id ? renamedScenario : currentScenario,
      );

      if (persistScenarios(nextScenarios)) {
        if (activeSavedScenario?.id === renamedScenario.id) {
          setActiveSavedScenario(renamedScenario);
        }

        setMessage('Scénario renommé.');
      }
    },
    [activeSavedScenario?.id, persistScenarios, savedScenarios],
  );

  const deleteSavedScenario = useCallback(
    (scenario: CalculatorScenarioEnvelope) => {
      const nextScenarios = savedScenarios.filter(
        (currentScenario) => currentScenario.id !== scenario.id,
      );

      if (persistScenarios(nextScenarios)) {
        if (activeSavedScenario?.id === scenario.id) {
          setActiveSavedScenario(null);
          setActiveSource('session');
          setSharedBaselineInput(null);
        }

        setMessage('Scénario supprimé.');
      }
    },
    [activeSavedScenario?.id, persistScenarios, savedScenarios],
  );

  const deleteAllSavedScenarios = useCallback(() => {
    if (persistScenarios([])) {
      setActiveSavedScenario(null);
      setActiveSource('session');
      setSharedBaselineInput(null);
      setMessage('Tous les scénarios enregistrés ont été supprimés.');
    }
  }, [persistScenarios]);

  const duplicateCurrentScenario = useCallback(() => {
    const existingVariants = variants.length
      ? variants
      : [
          {
            id: createScenarioId(),
            input: input.currentInput,
            label: 'Hypothèse A',
            source: activeSource,
          },
        ];

    if (existingVariants.length >= MAX_SESSION_VARIANTS) {
      setMessage('La limite de 5 hypothèses de comparaison est atteinte.');
      return;
    }

    const duplicateVariant = {
      id: createScenarioId(),
      input: input.currentInput,
      label:
        activeSavedScenario?.name || activeSource === 'shared'
          ? `${activeSavedScenario?.name ?? 'Hypothèse partagée'} — copie`
          : 'Hypothèse B',
      source: 'session' as const,
    };
    const nextVariants = [...existingVariants, duplicateVariant];

    setVariants(nextVariants);
    setActiveVariantId(duplicateVariant.id);
    setActiveSource('session');
    setSharedBaselineInput(null);
    input.onApplyInput(duplicateVariant.input);
    setMessage('Hypothèse ajoutée à la comparaison.');
  }, [activeSavedScenario?.name, activeSource, input, variants]);

  const openVariant = useCallback(
    (variant: SessionVariant) => {
      setActiveVariantId(variant.id);
      setActiveSource(variant.source);
      setSharedBaselineInput(
        variant.source === 'shared' ? variant.input : null,
      );
      input.onApplyInput(variant.input);
    },
    [input],
  );

  const removeVariant = useCallback(
    (variantId: string) => {
      const nextVariants = variants.filter(
        (variant) => variant.id !== variantId,
      );
      setVariants(nextVariants);

      if (activeVariantId === variantId) {
        const nextVariant = nextVariants[0];
        setActiveVariantId(nextVariant?.id ?? null);

        if (nextVariant) {
          input.onApplyInput(nextVariant.input);
        }
      }
    },
    [activeVariantId, input, variants],
  );

  const renameVariant = useCallback((variantId: string, label: string) => {
    const normalizedLabel = normalizeScenarioName(label);

    if (!normalizedLabel) {
      setMessage('Le nom du scénario doit contenir au moins un caractère.');
      return;
    }

    setVariants((currentVariants) =>
      currentVariants.map((variant) =>
        variant.id === variantId
          ? { ...variant, label: normalizedLabel }
          : variant,
      ),
    );
  }, []);

  const reloadConflictingSavedScenario = useCallback(() => {
    if (!conflict) {
      return;
    }

    openSavedScenario(conflict.scenario);
    setConflict(null);
  }, [conflict, openSavedScenario]);

  return {
    activeSavedScenario,
    activeSource,
    activeVariantId,
    conflict,
    deleteAllSavedScenarios,
    deleteSavedScenario,
    duplicateCurrentScenario,
    duplicateSavedScenario,
    hasUnsavedChanges,
    message,
    openSavedScenario,
    openVariant,
    refreshSavedScenarios,
    reloadConflictingSavedScenario,
    removeVariant,
    renameSavedScenario,
    renameVariant,
    saveCurrentScenario,
    savedScenarios,
    setConflict,
    setMessage,
    sourceLabel,
    storageAvailable: storageStatus === 'available',
    storageStatus,
    updateCurrentScenario,
    variants,
  };
}

function getSourceLabel(input: {
  activeSavedScenario: CalculatorScenarioEnvelope | null;
  activeSource: CalculatorScenarioSource;
  hasUnsavedChanges: boolean;
}) {
  if (input.activeSource === 'shared') {
    return input.hasUnsavedChanges
      ? 'Scénario partagé modifié — non enregistré'
      : 'Scénario chargé depuis un lien';
  }

  if (input.activeSavedScenario) {
    return input.hasUnsavedChanges
      ? 'Modifications non enregistrées'
      : 'Enregistré sur cet appareil';
  }

  return 'Scénario de session';
}

function getStorageFailureMessage(status: string) {
  if (status === 'limit_reached') {
    return 'La limite de 20 scénarios enregistrés est atteinte.';
  }

  if (status === 'quota_exceeded') {
    return 'Le quota de stockage local du navigateur est atteint.';
  }

  if (status === 'invalid_payload') {
    return 'Ce scénario contient des données incomplètes ou invalides. Vérifiez les champs avant de l’enregistrer.';
  }

  return 'Le stockage local n’est pas disponible dans ce navigateur.';
}

/** Own persistence, cross-tab conflicts and profile-scoped browser storage. */
function useScenarioStorage(
  activeSavedScenario: CalculatorScenarioEnvelope | null,
  setConflict: (conflict: ScenarioConflict) => void,
  setMessage: (message: string) => void,
) {
  const storageKey = scenarioStorageKey(useContext(ScenarioOwner));
  const [savedScenarios, setSavedScenarios] = useState<
    CalculatorScenarioEnvelope[]
  >([]);
  const [storageStatus, setStorageStatus] =
    useState<StorageStatus>('available');
  const refreshSavedScenarios = useCallback(() => {
    const result = readStoredScenarios(storageKey);
    setSavedScenarios(result.scenarios);
    setStorageStatus(result.status);
  }, [storageKey]);

  useEffect(() => {
    const timeoutId = window.setTimeout(refreshSavedScenarios, 0);

    return () => window.clearTimeout(timeoutId);
  }, [refreshSavedScenarios]);

  const persistScenarios = useCallback(
    (nextScenarios: CalculatorScenarioEnvelope[]) => {
      const result = writeStoredScenarios(nextScenarios, storageKey);

      if (result.status === 'saved') {
        setSavedScenarios(result.scenarios);
        setStorageStatus('available');
        return true;
      }

      setStorageStatus(
        result.status === 'limit_reached' || result.status === 'invalid_payload'
          ? 'available'
          : 'unavailable',
      );
      setMessage(getStorageFailureMessage(result.status));
      return false;
    },
    [storageKey, setMessage],
  );

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key !== storageKey) {
        return;
      }

      const result = readStoredScenarios(storageKey);
      setSavedScenarios(result.scenarios);
      setStorageStatus(result.status);

      if (!activeSavedScenario) {
        return;
      }

      const updatedScenario = result.scenarios.find(
        (scenario) => scenario.id === activeSavedScenario.id,
      );

      if (
        updatedScenario &&
        updatedScenario.updatedAt !== activeSavedScenario.updatedAt &&
        normalizeScenarioInput(updatedScenario.input) !==
          normalizeScenarioInput(activeSavedScenario.input)
      ) {
        setConflict({ scenario: updatedScenario });
      }
    }

    window.addEventListener('storage', handleStorage);

    return () => window.removeEventListener('storage', handleStorage);
  }, [activeSavedScenario, storageKey, setConflict]);

  return {
    savedScenarios,
    storageStatus,
    refreshSavedScenarios,
    persistScenarios,
  };
}
