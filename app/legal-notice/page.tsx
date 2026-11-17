import { redirect } from 'next/navigation';

import { APP_ROUTES } from '@/lib/constants/routes';

/** Old professional legal-notice URL forwards to current private-app information. */
export default function LegalNoticePage() {
  redirect(APP_ROUTES.privacy);
}
