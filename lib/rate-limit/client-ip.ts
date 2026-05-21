/**
 * @fileoverview Client IP extraction for request-scoped rate limits.
 */

const UNKNOWN_CLIENT_IP = 'unknown';

type HeaderLikeRequest = {
  headers: Headers;
};

/**
 * Returns the client IP used for IP-scoped rate limits.
 *
 * Patriviz is deployed behind a trusted platform proxy that terminates public
 * traffic and sanitizes forwarded headers before the request reaches Next.js.
 * Do not call this helper from an untrusted custom Node server unless that
 * server performs the same header sanitization.
 *
 * @param request Incoming request object with Web Headers.
 * @returns Client IP candidate, or "unknown" when no header is available.
 */
export function getClientIp(request: HeaderLikeRequest) {
  const forwardedFor = request.headers.get('x-forwarded-for');

  if (forwardedFor) {
    const firstForwardedIp = forwardedFor
      .split(',')
      .map((value) => value.trim())
      .find(Boolean);

    if (firstForwardedIp) {
      return firstForwardedIp;
    }
  }

  const realIp = request.headers.get('x-real-ip');

  return realIp?.trim() || UNKNOWN_CLIENT_IP;
}
