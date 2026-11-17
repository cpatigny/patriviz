/** Private deployment disables all new payment operations. */
export function isLegacyBillingEnabled() {
  return process.env.PATRIVIZ_LEGACY_BILLING_ENABLED === 'true';
}
