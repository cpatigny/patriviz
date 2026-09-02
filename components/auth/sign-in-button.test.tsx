import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const mockSignIn = jest.fn();

jest.mock('@/auth', () => ({
  signIn: mockSignIn,
}));

describe('SignInButton', () => {
  it('asks Google to show the account chooser', async () => {
    const { SignInButton } = await import('./sign-in-button');

    render(<SignInButton />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Continuer avec Google' }),
    );

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledWith(
        'google',
        { redirectTo: '/dashboard' },
        { prompt: 'select_account' },
      );
    });
  });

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
