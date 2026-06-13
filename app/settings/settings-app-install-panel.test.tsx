import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { SettingsAppInstallPanel } from './settings-app-install-panel';

describe('SettingsAppInstallPanel', () => {
  beforeEach(() => {
    setNavigatorValue('userAgent', 'Mozilla/5.0');
    setNavigatorValue('platform', 'Win32');
    setNavigatorValue('maxTouchPoints', 0);
    setMatchMedia();
  });

  it('shows a browser install button when installation is available', async () => {
    const promptMock = jest.fn<() => Promise<void>>().mockResolvedValue();
    const installEvent = new Event('beforeinstallprompt', {
      cancelable: true,
    }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted'; platform: string }>;
    };
    installEvent.prompt = promptMock;
    installEvent.userChoice = Promise.resolve({
      outcome: 'accepted',
      platform: 'web',
    });

    render(<SettingsAppInstallPanel />);

    act(() => {
      window.dispatchEvent(installEvent);
    });

    expect(
      screen.getByRole('button', { name: 'Installer Patriviz' }),
    ).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Installer Patriviz' }),
      );
      await installEvent.userChoice;
    });

    expect(promptMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Patriviz est déjà installé')).toBeInTheDocument();
  });

  it('shows iPhone home-screen instructions without technical wording', () => {
    setNavigatorValue(
      'userAgent',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    );
    setNavigatorValue('platform', 'iPhone');

    render(<SettingsAppInstallPanel />);

    expect(
      screen.getByText('Ajouter Patriviz à l’écran d’accueil'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Utilisez le menu de partage du navigateur, puis choisissez l’option pour ajouter Patriviz à l’écran d’accueil.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Installer Patriviz' }),
    ).not.toBeInTheDocument();
  });

  it('shows desktop guidance when no direct install button is available', () => {
    render(<SettingsAppInstallPanel />);

    expect(
      screen.getByText('Installer Patriviz sur cet ordinateur'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Ouvrez le menu de votre navigateur, puis choisissez l’option pour installer Patriviz ou créer un raccourci.',
      ),
    ).toBeInTheDocument();
  });

  it('shows installed status when already opened as an app', () => {
    setMatchMedia('(display-mode: standalone)');

    render(<SettingsAppInstallPanel />);

    expect(screen.getByText('Patriviz est déjà installé')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Vous l’ouvrez dans une fenêtre dédiée, comme une application.',
      ),
    ).toBeInTheDocument();
  });
});

function setNavigatorValue(
  property: 'maxTouchPoints' | 'platform' | 'userAgent',
  value: number | string,
) {
  Object.defineProperty(window.navigator, property, {
    configurable: true,
    value,
  });
}

function setMatchMedia(matchingQuery?: string) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: jest.fn((query: string) => ({
      addEventListener: jest.fn(),
      addListener: jest.fn(),
      dispatchEvent: jest.fn(),
      matches:
        query === matchingQuery ||
        (!matchingQuery && query === '(pointer: fine)'),
      media: query,
      onchange: null,
      removeEventListener: jest.fn(),
      removeListener: jest.fn(),
    })),
  });
}
