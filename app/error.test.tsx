import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import AppErrorPage from './error';

describe('app error boundary page', () => {
  it('renders the shared generic error state and logs the error', () => {
    const consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const error = new globalThis.Error('boom');

    render(<AppErrorPage error={error} unstable_retry={() => undefined} />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Une erreur est survenue',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Désolé, quelque chose s’est mal passé. Revenez à l’accueil ou contactez l’administrateur si le problème persiste.',
      ),
    ).toBeInTheDocument();
    expect(consoleErrorSpy).toHaveBeenCalledWith(error);

    consoleErrorSpy.mockRestore();
  });
});
