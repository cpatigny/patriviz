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
});
