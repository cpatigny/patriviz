import { redirect } from 'next/navigation';

import { AUTH_ERROR_CODES } from '@/lib/constants/auth-errors';
import { APP_ROUTES, AUTH_QUERY_PARAMS } from '@/lib/constants/routes';

/** Redirects the former login page to the single public entry. */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;
  const code = Array.isArray(error) ? error[0] : error;
  redirect(
    code === AUTH_ERROR_CODES.accessDenied
      ? `${APP_ROUTES.home}?${AUTH_QUERY_PARAMS.error}=${AUTH_ERROR_CODES.accessDenied}`
      : APP_ROUTES.home,
  );
}
