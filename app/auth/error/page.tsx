import { redirect } from 'next/navigation';

import { ACCESS_DENIED_REDIRECT } from '@/lib/constants/routes';

/** Returns failed Google sign-ins to the public entry without exposing details. */
export default function AuthErrorPage() {
  redirect(ACCESS_DENIED_REDIRECT);
}
