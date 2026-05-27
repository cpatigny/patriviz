/**
 * @fileoverview Same-origin validation helpers for mutating route handlers.
 */

export type SameOriginValidationResult =
  | { ok: true }
  | { ok: false; message: string; status: number };

const SAME_ORIGIN_REJECTION_MESSAGE =
  'Requete refusee pour des raisons de securite.';

/**
 * Validates that a mutating route request came from the same origin.
 *
 * @param request Incoming route-handler request.
 * @returns Success, or a response-ready rejection result.
 */
export function validateRouteHandlerSameOrigin(
  request: Request,
): SameOriginValidationResult {
  const origin = request.headers.get('origin');

  if (!origin) {
    return { ok: true };
  }

  const originUrl = parseOriginUrl(origin);
  const expectedHost = getFirstForwardedHeaderValue(
    request.headers.get('x-forwarded-host') ?? request.headers.get('host'),
  );

  if (!originUrl || !expectedHost || originUrl.host !== expectedHost) {
    return {
      message: SAME_ORIGIN_REJECTION_MESSAGE,
      ok: false,
      status: 403,
    };
  }

  const expectedProtocol = getFirstForwardedHeaderValue(
    request.headers.get('x-forwarded-proto'),
  );

  if (expectedProtocol && originUrl.protocol !== `${expectedProtocol}:`) {
    return {
      message: SAME_ORIGIN_REJECTION_MESSAGE,
      ok: false,
      status: 403,
    };
  }

  return { ok: true };
}

function parseOriginUrl(origin: string) {
  try {
    return new URL(origin);
  } catch {
    return null;
  }
}

function getFirstForwardedHeaderValue(value: string | null) {
  return value?.split(',')[0]?.trim() || null;
}
