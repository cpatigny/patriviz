import {
  createDataExportReauthChallenge,
  verifyDataExportReauthChallenge,
} from './data-export-reauth-challenge';

describe('data export reauth challenge', () => {
  it('accepts a signed challenge for the same token and user', () => {
    const challenge = createDataExportReauthChallenge({
      secret: 'test-secret',
      token: 'token-1',
      userId: 'user-1',
    });

    expect(
      verifyDataExportReauthChallenge({
        challenge,
        expectedUserId: 'user-1',
        secret: 'test-secret',
        token: 'token-1',
      }),
    ).toBe(true);
  });

  it('rejects tampered, wrong-user, and wrong-token challenges', () => {
    const challenge = createDataExportReauthChallenge({
      secret: 'test-secret',
      token: 'token-1',
      userId: 'user-1',
    });

    expect(
      verifyDataExportReauthChallenge({
        challenge,
        expectedUserId: 'user-2',
        secret: 'test-secret',
        token: 'token-1',
      }),
    ).toBe(false);
    expect(
      verifyDataExportReauthChallenge({
        challenge,
        expectedUserId: 'user-1',
        secret: 'test-secret',
        token: 'token-2',
      }),
    ).toBe(false);
    expect(
      verifyDataExportReauthChallenge({
        challenge: challenge.replace(/.$/, 'x'),
        expectedUserId: 'user-1',
        secret: 'test-secret',
        token: 'token-1',
      }),
    ).toBe(false);
  });
});
