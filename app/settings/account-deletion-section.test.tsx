import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { act, render, screen } from '@testing-library/react';

import type { AccountDeletionSection as AccountDeletionSectionComponent } from './account-deletion-section';

jest.mock('./actions', () => ({
  deleteCurrentAccountAction: jest.fn(),
  requestAccountDeletionReauthAction: jest.fn(),
}));

let AccountDeletionSection: typeof AccountDeletionSectionComponent;

describe('AccountDeletionSection', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-18T12:00:00.000Z'));
    ({ AccountDeletionSection } = await import('./account-deletion-section'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns to Google confirmation when the step-up window expires', () => {
    render(
      <AccountDeletionSection reauthExpiresAt="2026-05-18T12:00:01.000Z" />,
    );

    expect(screen.getByRole('button', { name: 'Supprimer' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Confirmer avec Google' }),
    ).not.toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(
      screen.getByRole('button', { name: 'Confirmer avec Google' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Supprimer' }),
    ).not.toBeInTheDocument();
  });
});
