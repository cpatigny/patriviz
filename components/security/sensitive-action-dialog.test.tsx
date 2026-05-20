import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';

import { SensitiveActionDialog } from './sensitive-action-dialog';

describe('SensitiveActionDialog', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-18T12:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns from the confirmation step to Google verification when the step-up window expires', () => {
    const onVerificationExpired = jest.fn();

    render(
      <SensitiveActionDialog
        open
        onOpenChange={jest.fn()}
        isVerified
        verifiedExpiresAt="2026-05-18T12:00:01.000Z"
        onVerificationExpired={onVerificationExpired}
        reauthAction={jest.fn(async () => undefined)}
        reauthDescription="Confirmez votre identité."
        trigger={<button type="button">Action sensible</button>}
      >
        <p>Étape de confirmation</p>
      </SensitiveActionDialog>,
    );

    expect(screen.getByText('Étape de confirmation')).toBeVisible();

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(onVerificationExpired).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Étape de confirmation')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Vérification requise' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Vérifier avec Google' }),
    ).toBeVisible();
  });

  it('blocks a stale confirmation submit and returns to Google verification', () => {
    const onSubmit = jest.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
    });

    render(
      <SensitiveActionDialog
        open
        onOpenChange={jest.fn()}
        isVerified
        verifiedExpiresAt="2026-05-18T12:00:01.000Z"
        reauthAction={jest.fn(async () => undefined)}
        reauthDescription="Confirmez votre identité."
        trigger={<button type="button">Action sensible</button>}
      >
        <form onSubmit={onSubmit}>
          <button type="submit">Confirmer</button>
        </form>
      </SensitiveActionDialog>,
    );

    jest.setSystemTime(new Date('2026-05-18T12:00:02.000Z'));

    fireEvent.click(screen.getByRole('button', { name: 'Confirmer' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByRole('heading', { name: 'Vérification requise' }),
    ).toBeVisible();
  });
});
