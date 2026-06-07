import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

jest.mock('@/components/errors/status-screen', () => ({
  StatusScreen: ({
    actions,
    description,
    title,
  }: {
    actions: ReactNode;
    description: string;
    title: string;
  }) => (
    <main>
      <h1>{title}</h1>
      <p>{description}</p>
      {actions}
    </main>
  ),
}));

describe('app error boundary page', () => {
  it('renders the shared generic error state and retries the segment', async () => {
    const { default: AppErrorPage } = await import('./error');
    const retryMock = jest.fn();
    const error = new globalThis.Error('boom');

    render(<AppErrorPage error={error} unstable_retry={retryMock} />);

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
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(retryMock).toHaveBeenCalledTimes(1);
  });
});
