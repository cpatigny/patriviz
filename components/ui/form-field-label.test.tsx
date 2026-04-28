import { render, screen } from '@testing-library/react';
import { describe, expect, it } from '@jest/globals';

import { FormFieldLabel } from '@/components/ui/form-field-label';

describe('FormFieldLabel', () => {
  it('renders a required marker accessibly', () => {
    render(
      <FormFieldLabel htmlFor="name" required>
        Nom du compte
      </FormFieldLabel>,
    );

    expect(screen.getByText('Nom du compte')).toBeVisible();
    expect(screen.getByText('*')).toBeVisible();
    expect(screen.getByText('(requis)')).toHaveClass('sr-only');
  });

  it('renders an optional marker', () => {
    render(
      <FormFieldLabel htmlFor="note" optional>
        Note
      </FormFieldLabel>,
    );

    expect(screen.getByText('Note')).toBeVisible();
    expect(screen.getByText('(optionnel)')).toBeVisible();
  });
});
