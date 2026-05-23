import { PublicHeaderServer } from '@/components/app/public-header-server';
import { StatusScreen } from '@/components/errors/status-screen';
import {
  AUTH_ERROR_CODES,
  AUTH_ERROR_CONTENT,
} from '@/lib/constants/auth-errors';

type AuthErrorPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

function resolveAuthErrorContent(errorCode?: string) {
  if (errorCode === AUTH_ERROR_CODES.accountBanned) {
    return AUTH_ERROR_CONTENT[AUTH_ERROR_CODES.accountBanned];
  }

  if (errorCode === AUTH_ERROR_CODES.configuration) {
    return AUTH_ERROR_CONTENT[AUTH_ERROR_CODES.configuration];
  }

  return AUTH_ERROR_CONTENT[AUTH_ERROR_CODES.default];
}

export default async function AuthErrorPage({
  searchParams,
}: AuthErrorPageProps) {
  const { error } = await searchParams;
  const errorCode = Array.isArray(error) ? error[0] : error;
  const content = resolveAuthErrorContent(errorCode);

  return (
    <StatusScreen
      title={content.title}
      description={content.description}
      header={<PublicHeaderServer />}
    />
  );
}
