import { ANALYTICS_CONSENT_VERSION } from './consent';

export const ACQUISITION_COOKIE = 'patriviz_acquisition';
export const ACQUISITION_VALUES = {
  campaign_source: new Set([
    'google',
    'meta',
    'reddit',
    'youtube',
    'newsletter',
  ]),
  campaign_medium: new Set([
    'cpc',
    'paid_social',
    'sponsor',
    'email',
    'organic',
  ]),
  campaign_name: new Set([
    'excel',
    'patrimoine',
    'tableau-de-bord',
    'calculateur',
    'manuel',
    'pea',
    'cto',
  ]),
};
export type Acquisition = Partial<
  Record<keyof typeof ACQUISITION_VALUES, string>
>;

/** Only predefined campaign labels may leave the browser, never arbitrary UTM values. */
export function sanitizeAcquisition(input: unknown): Acquisition {
  if (!input || typeof input !== 'object') return {};
  const result: Acquisition = {};
  for (const key of Object.keys(ACQUISITION_VALUES) as (keyof Acquisition)[]) {
    const value = (input as Record<string, unknown>)[key];
    if (typeof value === 'string' && ACQUISITION_VALUES[key].has(value))
      result[key] = value;
  }
  return result;
}

export function parseAcquisition(params: URLSearchParams): Acquisition {
  return sanitizeAcquisition({
    campaign_source: params.get('utm_source'),
    campaign_medium: params.get('utm_medium'),
    campaign_name: params.get('utm_campaign'),
  });
}

export function parseAcquisitionCookie(
  raw: string | null | undefined,
): Acquisition {
  if (!raw || raw.length > 1024) return {};
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(raw));
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !('version' in parsed) ||
      parsed.version !== ANALYTICS_CONSENT_VERSION ||
      !('attribution' in parsed)
    )
      return {};
    return sanitizeAcquisition(parsed.attribution);
  } catch {
    return {};
  }
}
