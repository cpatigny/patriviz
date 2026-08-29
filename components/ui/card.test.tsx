import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { Card, CardTitle } from './card';

describe('Card', () => {
  it('offers light-theme elevation without adding a dark-theme shadow', () => {
    render(<Card variant="elevated">Patrimoine</Card>);

    expect(screen.getByText('Patrimoine')).toHaveClass(
      'shadow-[0_0.75rem_2.5rem_rgb(15_23_42/0.07)]',
      'dark:shadow-none',
    );
  });
});

describe('CardTitle', () => {
  it('uses readable light-theme text while preserving the dark title color', () => {
    render(<CardTitle>Titre de carte</CardTitle>);

    expect(screen.getByText('Titre de carte')).toHaveClass(
      'text-foreground',
      'dark:text-white',
    );
  });
});
