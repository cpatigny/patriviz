import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { CardTitle } from './card';

describe('CardTitle', () => {
  it('uses readable light-theme text while preserving the dark title color', () => {
    render(<CardTitle>Titre de carte</CardTitle>);

    expect(screen.getByText('Titre de carte')).toHaveClass(
      'text-foreground',
      'dark:text-white',
    );
  });
});
