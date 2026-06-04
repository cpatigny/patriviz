import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

jest.mock('@/auth', () => ({
  signIn: jest.fn(),
}));

describe('SignInButton', () => {
  it('keeps the Google auth button readable on hover in light mode', async () => {
    const { SignInButton } = await import('./sign-in-button');

    render(<SignInButton />);

    const button = screen.getByRole('button', {
      name: 'Continuer avec Google',
    });

    expect(button.className).toContain('auth-provider-button');
    expect(button.className).toContain('hover:text-zinc-950');
    expect(button.className).not.toContain('hover:bg-app-action-primary-hover');
  });
});
