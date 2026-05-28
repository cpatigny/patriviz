/**
 * @fileoverview Safe JSON response parsing for client-side API calls.
 */

/**
 * Reads a Response body as a JSON object without throwing on empty or invalid
 * responses.
 *
 * @param response Fetch response returned by an API route.
 * @returns Parsed JSON object, or an empty object when the body is missing or invalid.
 */
export async function readJsonObjectResponse(
  response: Response,
): Promise<Record<string, unknown>> {
  const text = await response.text();

  if (!text) {
    return {};
  }

  try {
    const body: unknown = JSON.parse(text);
    return body && typeof body === 'object'
      ? (body as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
