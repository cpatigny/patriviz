import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { SignInLinkButton } from './sign-in-link-button';

describe('SignInLinkButton', () => {
  it('links to the dedicated login page without submitting OAuth', () => {
    render(<SignInLinkButton />);

    const link = screen.getByRole('link', { name: 'Connexion' });

    expect(link).toHaveAttribute('href', '/login');
    expect(link).not.toHaveAttribute('type', 'submit');
  });

  it('uses the product primary action treatment for public auth links', () => {
    render(<SignInLinkButton />);

    const link = screen.getByRole('link', { name: 'Connexion' });

    expect(link.className).toContain('bg-[var(--app-action-primary-surface)]');
    expect(link.className).toContain('text-[var(--app-action-primary-text)]');
    expect(link.className).toContain('hover:bg-app-action-primary-hover');
    expect(link.className).toContain(
      'hover:text-[var(--app-action-primary-text)]',
    );
  });
});
