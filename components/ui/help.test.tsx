import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { HelpPopover, HelpTooltip } from './help';

describe('help triggers', () => {
  it('renders tooltip and popover variants with accessible names', async () => {
    render(
      <div>
        <HelpTooltip label="Suivi" description="Texte d'aide desktop." />
        <HelpPopover label="Valorisé" description="Texte d'aide mobile." />
      </div>,
    );

    expect(
      screen.getByRole('button', {
        name: "Suivi : Texte d'aide desktop.",
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Aide : Valorisé' }));

    expect(await screen.findByText("Texte d'aide mobile.")).toBeInTheDocument();
  });
});
