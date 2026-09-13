-- Preserve each receipt's HTML across delivery retries; legacy receipts stay plain text.
ALTER TABLE "BillingWithdrawal" ADD COLUMN "receiptHtml" TEXT;
