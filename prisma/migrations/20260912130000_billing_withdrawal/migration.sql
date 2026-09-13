-- CreateEnum
CREATE TYPE "BillingWithdrawalStatus" AS ENUM ('ACCEPTED', 'PROCESSING', 'PENDING_REFUND', 'COMPLETED', 'MANUAL_REVIEW');

-- CreateTable
CREATE TABLE "BillingServiceConsent" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "noticeVersion" TEXT NOT NULL,
    "noticeText" TEXT NOT NULL,
    "termsVersion" TEXT NOT NULL,
    "termsHash" TEXT NOT NULL,
    "subscriptionId" TEXT,

    CONSTRAINT "BillingServiceConsent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingWithdrawal" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "concludedAt" TIMESTAMP(3) NOT NULL,
    "deadlineAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "receiptText" TEXT NOT NULL,
    "consentId" TEXT,
    "status" "BillingWithdrawalStatus" NOT NULL DEFAULT 'ACCEPTED',
    "claimToken" TEXT,
    "claimUntil" TIMESTAMP(3),
    "canceledAt" TIMESTAMP(3),
    "paymentPlanAt" TIMESTAMP(3),
    "errorCode" TEXT,
    "emailStatus" TEXT NOT NULL DEFAULT 'pending',
    "emailMessageId" TEXT,
    "emailLastAttemptAt" TIMESTAMP(3),
    "emailSentAt" TIMESTAMP(3),
    "emailClaimToken" TEXT,
    "emailClaimUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillingWithdrawal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingWithdrawalRefund" (
    "id" TEXT NOT NULL,
    "withdrawalId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "paymentIntentId" TEXT NOT NULL,
    "chargeId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "stripeRefundId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'planned',
    "attemptedAt" TIMESTAMP(3),
    "lastEventAt" TIMESTAMP(3),

    CONSTRAINT "BillingWithdrawalRefund_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingServiceConsent_subscriptionId_key" ON "BillingServiceConsent"("subscriptionId");

-- CreateIndex
CREATE INDEX "BillingServiceConsent_profileId_userId_idx" ON "BillingServiceConsent"("profileId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingWithdrawal_subscriptionId_key" ON "BillingWithdrawal"("subscriptionId");

-- CreateIndex
CREATE INDEX "BillingWithdrawal_profileId_userId_submittedAt_idx" ON "BillingWithdrawal"("profileId", "userId", "submittedAt");

-- CreateIndex
CREATE INDEX "BillingWithdrawal_status_claimUntil_idx" ON "BillingWithdrawal"("status", "claimUntil");

-- CreateIndex
CREATE INDEX "BillingWithdrawal_emailStatus_emailClaimUntil_idx" ON "BillingWithdrawal"("emailStatus", "emailClaimUntil");

-- CreateIndex
CREATE UNIQUE INDEX "BillingWithdrawalRefund_idempotencyKey_key" ON "BillingWithdrawalRefund"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "BillingWithdrawalRefund_stripeRefundId_key" ON "BillingWithdrawalRefund"("stripeRefundId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingWithdrawalRefund_withdrawalId_chargeId_key" ON "BillingWithdrawalRefund"("withdrawalId", "chargeId");

-- AddForeignKey
ALTER TABLE "BillingWithdrawalRefund" ADD CONSTRAINT "BillingWithdrawalRefund_withdrawalId_fkey" FOREIGN KEY ("withdrawalId") REFERENCES "BillingWithdrawal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
