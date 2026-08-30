import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import AccountsError from './error';

describe('AccountsError', () => {
  it('offers a safe retry without exposing the underlying error', () => {
    const resetMock = jest.fn();
    const error = new globalThis.Error('private database failure');
    error.stack = 'private stack trace';

    render(<AccountsError error={error} reset={resetMock} />);

    const main = screen.getByRole('main');
    expect(main).toHaveClass(
      'min-h-screen',
      'bg-background',
      'px-4',
      'sm:px-6',
      'lg:px-10',
    );
    expect(
      screen.getByRole('heading', {
        name: 'Impossible de charger vos comptes',
      }),
    ).toBeVisible();
    expect(
      screen.queryByText('private database failure'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('private stack trace')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(resetMock).toHaveBeenCalledTimes(1);
  });
});
