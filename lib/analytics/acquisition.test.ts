import { parseAcquisition, parseAcquisitionCookie } from './acquisition';
import { ANALYTICS_CONSENT_VERSION } from './consent';

describe('bounded campaign attribution', () => {
  it('keeps only supported acquisition labels, never arbitrary query data', () => {
    expect(
      parseAcquisition(
        new URLSearchParams(
          'utm_source=google&utm_medium=cpc&utm_campaign=excel&email=private@example.com&gclid=secret',
        ),
      ),
    ).toEqual({
      campaign_source: 'google',
      campaign_medium: 'cpc',
      campaign_name: 'excel',
    });
    expect(
      parseAcquisition(
        new URLSearchParams(
          'utm_source=private@example.com&utm_medium=https://evil.test&utm_campaign=account-123',
        ),
      ),
    ).toEqual({});
  });
  it('rejects old, malformed and oversized attribution cookies', () => {
    expect(parseAcquisitionCookie('broken')).toEqual({});
    expect(
      parseAcquisitionCookie(
        encodeURIComponent(
          JSON.stringify({
            version: 'old',
            attribution: { campaign_source: 'google' },
          }),
        ),
      ),
    ).toEqual({});
    expect(parseAcquisitionCookie('x'.repeat(3000))).toEqual({});
    expect(
      parseAcquisitionCookie(
        encodeURIComponent(
          JSON.stringify({
            version: ANALYTICS_CONSENT_VERSION,
            attribution: {
              campaign_source: 'google',
              campaign_name: 'private@example.com',
            },
          }),
        ),
      ),
    ).toEqual({ campaign_source: 'google' });
  });
});
