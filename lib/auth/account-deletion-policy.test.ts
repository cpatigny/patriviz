import {
  getSensitiveAuthExpiresAt,
  isAccountDeletionConfirmationValid,
  isSensitiveAuthRecent,
} from './account-deletion-policy';

describe('account deletion policy', () => {
  it('accepts only the exact destructive confirmation text', () => {
    expect(isAccountDeletionConfirmationValid('SUPPRIMER')).toBe(true);
    expect(isAccountDeletionConfirmationValid('supprimer')).toBe(false);
    expect(isAccountDeletionConfirmationValid('SUPPRIMER ')).toBe(true);
  });

  it('accepts sensitive authentication only inside the recent window', () => {
    const now = new Date('2026-05-18T12:00:00.000Z');

    expect(
      isSensitiveAuthRecent(new Date('2026-05-18T11:57:00.000Z'), now),
    ).toBe(true);
    expect(
      isSensitiveAuthRecent(new Date('2026-05-18T11:54:00.000Z'), now),
    ).toBe(false);
    expect(isSensitiveAuthRecent(null, now)).toBe(false);
  });

  it('derives the sensitive authentication expiration timestamp', () => {
    expect(
      getSensitiveAuthExpiresAt(new Date('2026-05-18T11:57:00.000Z')),
    ).toEqual(new Date('2026-05-18T12:02:00.000Z'));
    expect(getSensitiveAuthExpiresAt(null)).toBeNull();
  });
});
