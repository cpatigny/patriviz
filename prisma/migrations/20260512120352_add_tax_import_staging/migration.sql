-- CreateEnum
CREATE TYPE "PortfolioTaxImportKind" AS ENUM ('BROKERAGE_CSV', 'LIFE_INSURANCE_CSV', 'CRYPTO_CSV');

-- CreateEnum
CREATE TYPE "PortfolioTaxImportStatus" AS ENUM ('STAGED', 'APPLIED', 'REJECTED', 'FAILED');

-- CreateEnum
CREATE TYPE "PortfolioTaxImportRowStatus" AS ENUM ('PENDING', 'READY', 'ERROR', 'APPLIED', 'IGNORED');

-- CreateTable
CREATE TABLE "PortfolioTaxImportBatch" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "portfolioAccountId" TEXT,
    "kind" "PortfolioTaxImportKind" NOT NULL,
    "status" "PortfolioTaxImportStatus" NOT NULL DEFAULT 'STAGED',
    "fileName" TEXT,
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioTaxImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PortfolioTaxImportRow" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "rowIndex" INTEGER NOT NULL,
    "status" "PortfolioTaxImportRowStatus" NOT NULL DEFAULT 'PENDING',
    "rawData" JSONB NOT NULL,
    "normalizedData" JSONB,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioTaxImportRow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PortfolioTaxImportBatch_profileId_createdAt_idx" ON "PortfolioTaxImportBatch"("profileId", "createdAt");

-- CreateIndex
CREATE INDEX "PortfolioTaxImportBatch_portfolioAccountId_createdAt_idx" ON "PortfolioTaxImportBatch"("portfolioAccountId", "createdAt");

-- CreateIndex
CREATE INDEX "PortfolioTaxImportBatch_kind_status_idx" ON "PortfolioTaxImportBatch"("kind", "status");

-- CreateIndex
CREATE INDEX "PortfolioTaxImportRow_batchId_status_idx" ON "PortfolioTaxImportRow"("batchId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PortfolioTaxImportRow_batchId_rowIndex_key" ON "PortfolioTaxImportRow"("batchId", "rowIndex");

-- AddForeignKey
ALTER TABLE "PortfolioTaxImportBatch" ADD CONSTRAINT "PortfolioTaxImportBatch_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioTaxImportBatch" ADD CONSTRAINT "PortfolioTaxImportBatch_portfolioAccountId_fkey" FOREIGN KEY ("portfolioAccountId") REFERENCES "PortfolioAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioTaxImportRow" ADD CONSTRAINT "PortfolioTaxImportRow_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "PortfolioTaxImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
