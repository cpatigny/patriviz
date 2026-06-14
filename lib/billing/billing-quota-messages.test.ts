import {
  BILLING_QUOTA_ERROR_MESSAGES,
  getBillingQuotaErrorKey,
  isBillingQuotaErrorMessage,
} from './billing-quota-messages';

describe('billing quota messages', () => {
  it('recognizes current quota messages', () => {
    expect(
      getBillingQuotaErrorKey(BILLING_QUOTA_ERROR_MESSAGES.taxHistoryEntries),
    ).toBe('taxHistoryEntries');
    expect(
      isBillingQuotaErrorMessage(BILLING_QUOTA_ERROR_MESSAGES.valuations),
    ).toBe(true);
  });

  it('recognizes legacy quota copy that may still be returned during UI transitions', () => {
    expect(
      getBillingQuotaErrorKey(
        'Votre plan actuel ne permet pas d’ajouter plus de données fiscales. Passez à un plan supérieur depuis la facturation.',
      ),
    ).toBe('taxHistoryEntries');
  });

  it('rejects unrelated messages', () => {
    expect(
      getBillingQuotaErrorKey('La donnée fiscale est invalide.'),
    ).toBeNull();
    expect(isBillingQuotaErrorMessage(null)).toBe(false);
  });
});
