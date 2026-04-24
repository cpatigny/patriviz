/**
 * @vitest-environment node
 */
import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import {
  ACCESS_DENIED_REDIRECT,
  getAllowlistedSignInResult,
} from '@/lib/auth/allowlist';

import {
  countUsersByEmail,
  createAllowlistReader,
  disconnectTestDb,
  resetTestAuthState,
  seedAllowedUser,
} from '../support/test-auth-db';

describe('allowlist auth integration', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('allows an email present in AllowedUser', async () => {
    await seedAllowedUser('brother@example.com', 'Family access');

    await expect(
      getAllowlistedSignInResult(
        createAllowlistReader(),
        'Brother@example.com',
      ),
    ).resolves.toBe(true);
  });

  it('denies a non-allowlisted email without creating a user row', async () => {
    await expect(
      getAllowlistedSignInResult(
        createAllowlistReader(),
        'outsider@example.com',
      ),
    ).resolves.toBe(ACCESS_DENIED_REDIRECT);
    await expect(countUsersByEmail('outsider@example.com')).resolves.toBe(0);
  });
});
