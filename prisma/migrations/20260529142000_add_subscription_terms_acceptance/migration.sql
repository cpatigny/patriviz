-- AlterTable
ALTER TABLE "LegalAcceptance"
ADD COLUMN "subscriptionTermsVersion" TEXT,
ADD COLUMN "subscriptionTermsHash" TEXT;

-- DropIndex
DROP INDEX "LegalAcceptance_subjectHash_source_termsVersion_privacyVers_key";

-- CreateIndex
CREATE UNIQUE INDEX "LegalAcceptance_subjectHash_source_termsVersion_subscript_key" ON "LegalAcceptance"("subjectHash", "source", "termsVersion", "subscriptionTermsVersion", "privacyVersion", "termsHash", "subscriptionTermsHash", "privacyHash");
