/**
 * @fileoverview Privacy-safe server error tracking facade.
 */

import 'server-only';

import { createHash } from 'crypto';

import { writeServerLog, type ServerLogFields } from './server-logger';

export type ServerErrorTrackingContext = {
  event: string;
  fields?: ServerLogFields;
  operation?: string;
  route?: string;
};

/**
 * Captures a server-side error using structured logs without recording raw
 * financial payloads, personal data, or untrusted request bodies.
 *
 * @param error Unknown caught error value.
 * @param context Stable event metadata that is safe to send to production logs.
 */
export function captureServerError(
  error: unknown,
  context: ServerErrorTrackingContext,
): void {
  writeServerLog({
    event: context.event,
    fields: {
      ...context.fields,
      errorDigest: getErrorDigest(error),
      errorMessageHash: getErrorMessageHash(error),
      errorType: getErrorType(error),
      operation: context.operation,
      route: context.route,
    },
    level: 'error',
  });
}

function getErrorType(error: unknown): string {
  if (error instanceof Error) {
    return error.name || 'Error';
  }

  return typeof error;
}

function getErrorDigest(error: unknown): string | undefined {
  if (
    error instanceof Error &&
    'digest' in error &&
    typeof error.digest === 'string'
  ) {
    return error.digest;
  }

  return undefined;
}

function getErrorMessageHash(error: unknown): string | undefined {
  if (!(error instanceof Error) || !error.message) {
    return undefined;
  }

  return createHash('sha256').update(error.message).digest('hex').slice(0, 16);
}
