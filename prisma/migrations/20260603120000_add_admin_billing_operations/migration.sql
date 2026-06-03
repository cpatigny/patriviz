-- CreateEnum
CREATE TYPE "AdminBillingOperationAction" AS ENUM ('BAN', 'ADMIN_DELETE', 'GRANT_FREE_FOREVER', 'REACTIVATE');

-- CreateEnum
CREATE TYPE "AdminBillingOperationStatus" AS ENUM ('PENDING', 'STRIPE_CANCELED', 'REFUNDED', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "AdminBillingOperationReason" AS ENUM ('SECURITY_RISK', 'TERMS_VIOLATION', 'ABUSE_OR_QUOTA_CIRCUMVENTION', 'FRAUD_OR_PAYMENT_ABUSE', 'LEGAL_OR_COMPLIANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "AdminBillingOperationRefundPolicy" AS ENUM ('PRORATED_REFUND', 'NO_REFUND', 'NOT_APPLICABLE');

-- CreateTable
CREATE TABLE "AdminBillingOperation" (
    "id" TEXT NOT NULL,
    "action" "AdminBillingOperationAction" NOT NULL,
    "status" "AdminBillingOperationStatus" NOT NULL DEFAULT 'PENDING',
    "reason" "AdminBillingOperationReason",
    "refundPolicy" "AdminBillingOperationRefundPolicy" NOT NULL DEFAULT 'NOT_APPLICABLE',
    "internalNote" TEXT,
    "adminUserId" TEXT,
    "targetUserId" TEXT,
    "targetProfileId" TEXT,
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "stripePaymentIntentId" TEXT,
    "stripeRefundId" TEXT,
    "refundAmountCents" INTEGER,
    "refundCurrency" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),

    CONSTRAINT "AdminBillingOperation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminBillingOperation_idempotencyKey_key" ON "AdminBillingOperation"("idempotencyKey");

-- CreateIndex
CREATE INDEX "AdminBillingOperation_targetUserId_createdAt_idx" ON "AdminBillingOperation"("targetUserId", "createdAt");

-- CreateIndex
CREATE INDEX "AdminBillingOperation_targetProfileId_createdAt_idx" ON "AdminBillingOperation"("targetProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "AdminBillingOperation_action_status_idx" ON "AdminBillingOperation"("action", "status");

-- CreateIndex
CREATE INDEX "AdminBillingOperation_status_createdAt_idx" ON "AdminBillingOperation"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AdminBillingOperation_stripeSubscriptionId_idx" ON "AdminBillingOperation"("stripeSubscriptionId");
