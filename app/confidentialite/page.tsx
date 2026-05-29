import { permanentRedirect } from 'next/navigation';

import { APP_ROUTES } from '@/lib/constants/routes';

/**
 * Redirects the previous French privacy policy URL to the canonical English
 * legal route while preserving old links.
 */
export default function LegacyPrivacyPolicyPage() {
  permanentRedirect(APP_ROUTES.privacy);
}
