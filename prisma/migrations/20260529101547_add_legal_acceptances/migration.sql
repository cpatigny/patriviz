-- CreateEnum
CREATE TYPE "LegalAcceptanceSource" AS ENUM ('CHECKOUT');

-- CreateTable
CREATE TABLE "LegalAcceptance" (
    "id" TEXT NOT NULL,
    "profileId" TEXT,
    "userId" TEXT,
    "subjectHash" TEXT NOT NULL,
    "source" "LegalAcceptanceSource" NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL,
    "termsVersion" TEXT NOT NULL,
    "privacyVersion" TEXT NOT NULL,
    "termsHash" TEXT NOT NULL,
    "privacyHash" TEXT NOT NULL,
    "ipHash" TEXT,
    "userAgent" TEXT,
    "deletedAccountAt" TIMESTAMP(3),
    "retentionUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LegalAcceptance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LegalAcceptance_profileId_userId_idx" ON "LegalAcceptance"("profileId", "userId");

-- CreateIndex
CREATE INDEX "LegalAcceptance_subjectHash_acceptedAt_idx" ON "LegalAcceptance"("subjectHash", "acceptedAt");

-- CreateIndex
CREATE INDEX "LegalAcceptance_retentionUntil_idx" ON "LegalAcceptance"("retentionUntil");

-- CreateIndex
CREATE UNIQUE INDEX "LegalAcceptance_subjectHash_source_termsVersion_privacyVers_key" ON "LegalAcceptance"("subjectHash", "source", "termsVersion", "privacyVersion", "termsHash", "privacyHash");

-- AddForeignKey
ALTER TABLE "LegalAcceptance" ADD CONSTRAINT "LegalAcceptance_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LegalAcceptance" ADD CONSTRAINT "LegalAcceptance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
