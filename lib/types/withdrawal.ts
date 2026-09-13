/** @fileoverview Safe shared contracts for declarations and billing withdrawal UI. */
export type WithdrawalIdentity = { profileId: string; userId: string };
/** Immutable email payload; absent HTML retains the original legacy send body. */
export type WithdrawalReceiptEmail = {
  id: string;
  email: string;
  receiptText: string;
  receiptHtml?: string | null;
};
export type WithdrawalStatus =
  | 'ACCEPTED'
  | 'PROCESSING'
  | 'PENDING_REFUND'
  | 'COMPLETED'
  | 'MANUAL_REVIEW';
export type WithdrawalReceipt = {
  id: string;
  status: WithdrawalStatus;
  submittedAt: Date;
  concludedAt: Date;
  deadlineAt: Date;
  name: string;
  email: string;
  receiptText: string;
  refundAmountCents: number;
  refundCurrency: string | null;
  emailStatus: string;
  contractReference: string;
};
export type WithdrawalPreview = {
  status: 'eligible' | 'expired' | 'unavailable' | 'accepted' | 'no_contract';
  hasHistory?: boolean;
  concludedAt: Date | null;
  deadlineAt: Date | null;
  consentProrata: boolean;
  contractReference: string | null;
  receipt: WithdrawalReceipt | null;
};
