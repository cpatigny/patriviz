'use client';

/**
 * @fileoverview Client-side install guidance for opening Patriviz like an app.
 */

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { CheckCircle2, Download, Monitor, Smartphone } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';

type InstallPlatform = 'android' | 'desktop' | 'ios' | 'other';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
};

type InstallState = {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isStandalone: boolean;
  platform: InstallPlatform;
};

const INITIAL_INSTALL_STATE: InstallState = {
  deferredPrompt: null,
  isStandalone: false,
  platform: 'other',
};

/**
 * Renders device-aware installation guidance for the current browser.
 *
 * @returns Install status, instructions, and an install button when available.
 */
export function SettingsAppInstallPanel() {
  const [installState, setInstallState] = useState(INITIAL_INSTALL_STATE);

  useEffect(() => {
    const updateBaseState = () => {
      setInstallState((currentState) => ({
        ...currentState,
        isStandalone: isOpenedAsApp(),
        platform: detectInstallPlatform(),
      }));
    };
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallState((currentState) => ({
        ...currentState,
        deferredPrompt: event as BeforeInstallPromptEvent,
      }));
    };
    const handleAppInstalled = () => {
      setInstallState((currentState) => ({
        ...currentState,
        deferredPrompt: null,
        isStandalone: true,
      }));
    };

    updateBaseState();
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt,
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const installCopy = getInstallCopy(installState);
  const deferredPrompt = installState.deferredPrompt;

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
      <div className="flex min-w-0 gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
          <installCopy.icon aria-hidden="true" className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium text-white">{installCopy.title}</p>
          <p className="text-muted-foreground max-w-2xl text-sm leading-6">
            {installCopy.description}
          </p>
          {installCopy.help ? (
            <p className="text-muted-foreground max-w-2xl text-sm leading-6">
              {installCopy.help}
            </p>
          ) : null}
        </div>
      </div>

      {deferredPrompt && !installState.isStandalone ? (
        <ActionButton
          type="button"
          className="w-fit"
          iconStart={<Download aria-hidden="true" className="h-4 w-4" />}
          onClick={() => {
            void installFromPrompt(deferredPrompt, setInstallState);
          }}
        >
          Installer Patriviz
        </ActionButton>
      ) : null}
    </div>
  );
}

function getInstallCopy({
  deferredPrompt,
  isStandalone,
  platform,
}: InstallState) {
  if (isStandalone) {
    return {
      description:
        'Vous l’ouvrez dans une fenêtre dédiée, comme une application.',
      icon: CheckCircle2,
      title: 'Patriviz est déjà installé',
    };
  }

  if (deferredPrompt) {
    return {
      description:
        'Ajoutez Patriviz à votre appareil pour l’ouvrir plus rapidement.',
      icon: Download,
      title: 'Installer Patriviz sur cet appareil',
    };
  }

  if (platform === 'ios') {
    return {
      description:
        'Ajoutez Patriviz à votre écran d’accueil pour l’ouvrir comme une application.',
      help: 'Utilisez le menu de partage du navigateur, puis choisissez l’option pour ajouter Patriviz à l’écran d’accueil.',
      icon: Smartphone,
      title: 'Ajouter Patriviz à l’écran d’accueil',
    };
  }

  if (platform === 'android') {
    return {
      description:
        'Ajoutez Patriviz à votre écran d’accueil pour l’ouvrir comme une application.',
      help: 'Ouvrez le menu de votre navigateur, puis choisissez l’option pour installer Patriviz ou l’ajouter à l’écran d’accueil.',
      icon: Smartphone,
      title: 'Ajouter Patriviz à l’écran d’accueil',
    };
  }

  if (platform === 'desktop') {
    return {
      description:
        'Installez Patriviz sur votre ordinateur pour l’ouvrir dans une fenêtre dédiée.',
      help: 'Ouvrez le menu de votre navigateur, puis choisissez l’option pour installer Patriviz ou créer un raccourci.',
      icon: Monitor,
      title: 'Installer Patriviz sur cet ordinateur',
    };
  }

  return {
    description:
      'Ajoutez Patriviz à votre appareil pour l’ouvrir plus rapidement.',
    help: 'Ouvrez le menu de votre navigateur, puis cherchez l’option pour installer Patriviz ou l’ajouter à votre appareil.',
    icon: Download,
    title: 'Installer Patriviz',
  };
}

async function installFromPrompt(
  promptEvent: BeforeInstallPromptEvent,
  setInstallState: Dispatch<SetStateAction<InstallState>>,
) {
  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;

  setInstallState((currentState) => ({
    ...currentState,
    deferredPrompt: null,
    isStandalone: choice.outcome === 'accepted',
  }));
}

function detectInstallPlatform(): InstallPlatform {
  const userAgent = window.navigator.userAgent;
  const platform = window.navigator.platform;
  const maxTouchPoints = window.navigator.maxTouchPoints;
  const isIos =
    /iPad|iPhone|iPod/.test(userAgent) ||
    (platform === 'MacIntel' && maxTouchPoints > 1);

  if (isIos) {
    return 'ios';
  }

  if (/Android/.test(userAgent)) {
    return 'android';
  }

  if (window.matchMedia('(pointer: fine)').matches) {
    return 'desktop';
  }

  return 'other';
}

function isOpenedAsApp() {
  const navigatorWithStandalone = window.navigator as Navigator & {
    standalone?: boolean;
  };

  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    navigatorWithStandalone.standalone === true
  );
}
