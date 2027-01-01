/**
 * @fileoverview Request-only session binding for post-OAuth step-up checks.
 */
import 'server-only';

import { cookies } from 'next/headers';

/**
 * Read the current opaque database session after Auth.js has completed OAuth.
 * The caller separately authenticates the user. Reject ambiguous cookie sets.
 * @returns The session token for one-way key derivation only, or null.
 */
export async function currentSensitiveSession() {
  const store = await cookies();
  const secure = store.get('__Secure-authjs.session-token')?.value;
  const local = store.get('authjs.session-token')?.value;
  if (secure && local) return null;
  return secure || local || null;
}
