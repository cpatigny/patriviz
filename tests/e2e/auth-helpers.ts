import type { BrowserContext } from '@playwright/test';

import type { UserRole } from '../../lib/types/auth';
import {
  seedAuthenticatedSession,
  sessionCookieName,
  testBaseUrl,
} from '../support/test-auth-db';

type SeededSessionInput = {
  email: string;
  name?: string;
  role?: UserRole;
  sensitiveAuthVerifiedAt?: Date | null;
};

/**
 * Seeds an authenticated user session and attaches the matching auth cookie to
 * the Playwright browser context.
 *
 * @param context - Browser context receiving the session cookie.
 * @param input - User/session attributes to seed.
 * @returns Seeded session and user records.
 */
export async function signInWithSeededSession(
  context: BrowserContext,
  input: SeededSessionInput,
) {
  const seededSession = await seedAuthenticatedSession(input);

  await context.addCookies([
    {
      name: sessionCookieName,
      value: seededSession.sessionToken,
      url: testBaseUrl,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);

  return seededSession;
}
