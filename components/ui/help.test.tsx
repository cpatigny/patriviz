import { beforeEach, describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { HelpPopover, HelpTooltip, ResponsiveHelp } from './help';

describe('help triggers', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn((query: string) => ({
        addEventListener: jest.fn(),
        addListener: jest.fn(),
        dispatchEvent: jest.fn(),
        matches: false,
        media: query,
        onchange: null,
        removeEventListener: jest.fn(),
        removeListener: jest.fn(),
      })),
    });
  });

  it('renders tooltip and popover variants with accessible names', async () => {
    render(
      <div>
        <HelpTooltip label="Suivi" description="Texte d'aide desktop." />
        <HelpPopover label="Valorisé" description="Texte d'aide mobile." />
        <ResponsiveHelp
          label="Prix de revient"
          description="Texte d'aide responsive."
        />
      </div>,
    );

    expect(
      screen.getByRole('button', {
        name: "Suivi : Texte d'aide desktop.",
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Aide : Valorisé' }));

    expect(await screen.findByText("Texte d'aide mobile.")).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Aide : Prix de revient' }),
    ).toBeInTheDocument();
  });

  it('uses tooltip mode for precise hover pointers', () => {
    jest.mocked(window.matchMedia).mockReturnValue({
      addEventListener: jest.fn(),
      addListener: jest.fn(),
      dispatchEvent: jest.fn(),
      matches: true,
      media: '(hover: hover) and (pointer: fine)',
      onchange: null,
      removeEventListener: jest.fn(),
      removeListener: jest.fn(),
    });

    render(
      <ResponsiveHelp
        label="Prix de revient"
        description="Texte d'aide responsive."
      />,
    );

    expect(
      screen.getByRole('button', {
        name: "Prix de revient : Texte d'aide responsive.",
      }),
    ).toBeInTheDocument();
  });
});
