import { PublicHeaderServer } from '@/components/app/public-header-server';
import { StatusScreen } from '@/components/errors/status-screen';
import {
  AUTH_ERROR_CODES,
  AUTH_ERROR_CONTENT,
} from '@/lib/constants/auth-errors';
import {
  ADMIN_BILLING_OPERATION_REASON_USER_MESSAGES,
  ADMIN_BILLING_OPERATION_REASONS,
  type AdminBillingOperationReason,
} from '@/lib/constants/admin-billing';

type AuthErrorPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    reason?: string | string[];
  }>;
};

function resolveAuthErrorContent(errorCode?: string, reason?: string) {
  if (errorCode === AUTH_ERROR_CODES.accountBanned) {
    const banReason = resolveBanReason(reason);

    return {
      ...AUTH_ERROR_CONTENT[AUTH_ERROR_CODES.accountBanned],
      ...(banReason
        ? {
            description:
              ADMIN_BILLING_OPERATION_REASON_USER_MESSAGES[banReason],
          }
        : {}),
    };
  }

  if (errorCode === AUTH_ERROR_CODES.configuration) {
    return AUTH_ERROR_CONTENT[AUTH_ERROR_CODES.configuration];
  }

  return AUTH_ERROR_CONTENT[AUTH_ERROR_CODES.default];
}

export default async function AuthErrorPage({
  searchParams,
}: AuthErrorPageProps) {
  const { error, reason } = await searchParams;
  const errorCode = Array.isArray(error) ? error[0] : error;
  const reasonCode = Array.isArray(reason) ? reason[0] : reason;
  const content = resolveAuthErrorContent(errorCode, reasonCode);

  return (
    <StatusScreen
      title={content.title}
      description={content.description}
      header={<PublicHeaderServer />}
    />
  );
}

function resolveBanReason(reason?: string): AdminBillingOperationReason | null {
  if (!reason) {
    return null;
  }

  return Object.values(ADMIN_BILLING_OPERATION_REASONS).includes(
    reason as AdminBillingOperationReason,
  )
    ? (reason as AdminBillingOperationReason)
    : null;
}
