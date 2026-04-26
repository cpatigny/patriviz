import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { StatusAlert } from './status-alert';

describe('StatusAlert', () => {
  it('renders a titled error alert with its icon and message', () => {
    render(
      <StatusAlert
        variant="error"
        title="Ajout impossible"
        description="L’adresse existe déjà dans les accès autorisés."
      />,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Ajout impossible')).toBeInTheDocument();
    expect(
      screen.getByText('L’adresse existe déjà dans les accès autorisés.'),
    ).toBeInTheDocument();
  });
});
