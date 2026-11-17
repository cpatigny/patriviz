/** @fileoverview Retired analytics endpoint kept closed for old browser bundles. */
import { NextResponse, type NextRequest } from 'next/server';

/** Refuses historical analytics requests without reading cookies or writing events.
 * This retired endpoint is intentionally exempt from rate limiting because it only returns 410.
 */
export function POST(request: NextRequest): NextResponse {
  void request;
  return NextResponse.json(
    { events: [] },
    { status: 410, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
