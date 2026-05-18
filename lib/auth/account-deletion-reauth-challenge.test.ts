import {
  createAccountDeletionReauthChallenge,
  verifyAccountDeletionReauthChallenge,
} from './account-deletion-reauth-challenge';

describe('account deletion reauth challenge', () => {
  it('accepts a signed challenge for the same token and user', () => {
    const challenge = createAccountDeletionReauthChallenge({
      secret: 'test-secret',
      token: 'token-1',
      userId: 'user-1',
    });

    expect(
      verifyAccountDeletionReauthChallenge({
        challenge,
        expectedUserId: 'user-1',
        secret: 'test-secret',
        token: 'token-1',
      }),
    ).toBe(true);
  });

  it('rejects tampered, wrong-user, and wrong-token challenges', () => {
    const challenge = createAccountDeletionReauthChallenge({
      secret: 'test-secret',
      token: 'token-1',
      userId: 'user-1',
    });

    expect(
      verifyAccountDeletionReauthChallenge({
        challenge,
        expectedUserId: 'user-2',
        secret: 'test-secret',
        token: 'token-1',
      }),
    ).toBe(false);
    expect(
      verifyAccountDeletionReauthChallenge({
        challenge,
        expectedUserId: 'user-1',
        secret: 'test-secret',
        token: 'token-2',
      }),
    ).toBe(false);
    expect(
      verifyAccountDeletionReauthChallenge({
        challenge: challenge.replace(/.$/, 'x'),
        expectedUserId: 'user-1',
        secret: 'test-secret',
        token: 'token-1',
      }),
    ).toBe(false);
  });
});
