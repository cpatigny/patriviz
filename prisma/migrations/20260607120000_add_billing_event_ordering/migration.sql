-- Track the latest Stripe event timestamp applied to each billing row so
-- valid but stale webhook events cannot overwrite newer subscription state.
ALTER TABLE "BillingSubscription"
ADD COLUMN "lastStripeEventCreatedAt" TIMESTAMP(3);

CREATE INDEX "BillingSubscription_lastStripeEventCreatedAt_idx" ON "BillingSubscription"("lastStripeEventCreatedAt");
