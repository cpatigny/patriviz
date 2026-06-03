/**
 * @fileoverview Shared labels and identifiers for admin billing operations.
 */

export const ADMIN_BILLING_OPERATION_REASONS = {
  abuseOrQuotaCircumvention: 'ABUSE_OR_QUOTA_CIRCUMVENTION',
  fraudOrPaymentAbuse: 'FRAUD_OR_PAYMENT_ABUSE',
  legalOrCompliance: 'LEGAL_OR_COMPLIANCE',
  other: 'OTHER',
  securityRisk: 'SECURITY_RISK',
  termsViolation: 'TERMS_VIOLATION',
} as const;

export type AdminBillingOperationReason =
  (typeof ADMIN_BILLING_OPERATION_REASONS)[keyof typeof ADMIN_BILLING_OPERATION_REASONS];

export const ADMIN_BILLING_OPERATION_REFUND_POLICIES = {
  noRefund: 'NO_REFUND',
  notApplicable: 'NOT_APPLICABLE',
  proratedRefund: 'PRORATED_REFUND',
} as const;

export type AdminBillingOperationRefundPolicy =
  (typeof ADMIN_BILLING_OPERATION_REFUND_POLICIES)[keyof typeof ADMIN_BILLING_OPERATION_REFUND_POLICIES];

export const ADMIN_BILLING_OPERATION_REASON_LABELS = {
  [ADMIN_BILLING_OPERATION_REASONS.abuseOrQuotaCircumvention]:
    'Abus ou contournement des limites',
  [ADMIN_BILLING_OPERATION_REASONS.fraudOrPaymentAbuse]:
    'Fraude ou abus de paiement',
  [ADMIN_BILLING_OPERATION_REASONS.legalOrCompliance]:
    'Obligation légale ou conformité',
  [ADMIN_BILLING_OPERATION_REASONS.other]: 'Autre motif',
  [ADMIN_BILLING_OPERATION_REASONS.securityRisk]: 'Risque de sécurité',
  [ADMIN_BILLING_OPERATION_REASONS.termsViolation]: 'Violation des CGU',
} as const satisfies Record<AdminBillingOperationReason, string>;

export const ADMIN_BILLING_OPERATION_REASON_USER_MESSAGES = {
  [ADMIN_BILLING_OPERATION_REASONS.abuseOrQuotaCircumvention]:
    'Votre compte a été suspendu à la suite d’un usage abusif ou d’un contournement des règles du service.',
  [ADMIN_BILLING_OPERATION_REASONS.fraudOrPaymentAbuse]:
    'Votre compte a été suspendu à la suite d’un problème lié au paiement ou à un usage frauduleux.',
  [ADMIN_BILLING_OPERATION_REASONS.legalOrCompliance]:
    'Votre compte a été suspendu pour répondre à une obligation légale ou de conformité.',
  [ADMIN_BILLING_OPERATION_REASONS.other]:
    'Votre compte a été suspendu après examen par Patriviz.',
  [ADMIN_BILLING_OPERATION_REASONS.securityRisk]:
    'Votre compte a été suspendu afin de protéger la sécurité du service ou des utilisateurs.',
  [ADMIN_BILLING_OPERATION_REASONS.termsViolation]:
    'Votre compte a été suspendu à la suite d’une violation des Conditions générales d’utilisation.',
} as const satisfies Record<AdminBillingOperationReason, string>;

export const ADMIN_BILLING_NO_REFUND_REASONS =
  new Set<AdminBillingOperationReason>([
    ADMIN_BILLING_OPERATION_REASONS.fraudOrPaymentAbuse,
    ADMIN_BILLING_OPERATION_REASONS.securityRisk,
  ]);

export const ADMIN_BILLING_OPERATION_REFUND_POLICY_LABELS = {
  [ADMIN_BILLING_OPERATION_REFUND_POLICIES.noRefund]:
    'Exception sans remboursement',
  [ADMIN_BILLING_OPERATION_REFUND_POLICIES.notApplicable]: 'Non applicable',
  [ADMIN_BILLING_OPERATION_REFUND_POLICIES.proratedRefund]:
    'Remboursement prorata',
} as const satisfies Record<AdminBillingOperationRefundPolicy, string>;
