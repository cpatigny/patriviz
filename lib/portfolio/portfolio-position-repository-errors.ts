/**
 * @fileoverview Error classifiers for Prisma-backed portfolio-position writes.
 */

/**
 * Detects the account-scoped ISIN uniqueness failure raised by Prisma.
 *
 * @param error Unknown error thrown by a Prisma write.
 * @returns `true` when the error is the portfolio-position
 * `portfolioAccountId + isin` unique constraint.
 */
export function isPortfolioPositionIsinUniqueConstraintError(error: unknown) {
  const message = getErrorMessage(error);
  const isUniqueConstraintFailure =
    isPrismaKnownRequestError(error, 'P2002') ||
    message.includes('Unique constraint failed');

  if (!isUniqueConstraintFailure) {
    return false;
  }

  const target =
    typeof error === 'object' && error !== null && 'meta' in error
      ? (error as { meta?: { target?: unknown } }).meta?.target
      : undefined;

  if (Array.isArray(target)) {
    const normalizedTarget = target.map((field) =>
      String(field).replaceAll('"', ''),
    );

    return (
      normalizedTarget.includes('portfolioAccountId') &&
      normalizedTarget.includes('isin')
    );
  }

  return (
    String(target ?? '').includes('isin') ||
    message.includes('isin') ||
    message.includes('"portfolioAccountId"')
  );
}

function getErrorMessage(error: unknown) {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as { message?: unknown }).message === 'string'
  ) {
    return (error as { message: string }).message;
  }

  return '';
}

function isPrismaKnownRequestError(
  error: unknown,
  code: string,
): error is { code: string; meta?: { target?: unknown } } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
}
