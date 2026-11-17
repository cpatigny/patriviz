import { redirect } from 'next/navigation';

import { APP_ROUTES } from '@/lib/constants/routes';

/** Cookie information now lives in the public privacy policy. */
export default function CookiesPolicyPage() {
  redirect(APP_ROUTES.privacy);
}
