-- CreateEnum
CREATE TYPE "PortfolioImportKind" AS ENUM ('VALUATIONS_CSV', 'POSITIONS_CSV', 'TRANSACTIONS_CSV');

-- CreateEnum
CREATE TYPE "PortfolioImportStatus" AS ENUM ('STAGED', 'APPLIED', 'REJECTED', 'FAILED');

-- CreateEnum
CREATE TYPE "PortfolioImportRowStatus" AS ENUM ('READY', 'NEEDS_RESOLUTION', 'ERROR', 'APPLIED', 'IGNORED');

-- CreateTable
CREATE TABLE "PortfolioImportBatch" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "portfolioAccountId" TEXT NOT NULL,
    "kind" "PortfolioImportKind" NOT NULL,
    "status" "PortfolioImportStatus" NOT NULL DEFAULT 'STAGED',
    "fileName" TEXT,
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PortfolioImportRow" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "rowIndex" INTEGER NOT NULL,
    "status" "PortfolioImportRowStatus" NOT NULL DEFAULT 'ERROR',
    "rawData" JSONB NOT NULL,
    "normalizedData" JSONB,
    "errorMessage" TEXT,
    "externalId" TEXT,
    "rowHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioImportRow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PortfolioImportBatch_profileId_createdAt_idx" ON "PortfolioImportBatch"("profileId", "createdAt");

-- CreateIndex
CREATE INDEX "PortfolioImportBatch_profileId_status_idx" ON "PortfolioImportBatch"("profileId", "status");

-- CreateIndex
CREATE INDEX "PortfolioImportBatch_portfolioAccountId_createdAt_idx" ON "PortfolioImportBatch"("portfolioAccountId", "createdAt");

-- CreateIndex
CREATE INDEX "PortfolioImportBatch_kind_status_idx" ON "PortfolioImportBatch"("kind", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PortfolioImportRow_batchId_rowIndex_key" ON "PortfolioImportRow"("batchId", "rowIndex");

-- CreateIndex
CREATE INDEX "PortfolioImportRow_batchId_status_idx" ON "PortfolioImportRow"("batchId", "status");

-- CreateIndex
CREATE INDEX "PortfolioImportRow_batchId_status_rowIndex_idx" ON "PortfolioImportRow"("batchId", "status", "rowIndex");

-- CreateIndex
CREATE INDEX "PortfolioImportRow_externalId_idx" ON "PortfolioImportRow"("externalId");

-- CreateIndex
CREATE INDEX "PortfolioImportRow_rowHash_idx" ON "PortfolioImportRow"("rowHash");

-- AddForeignKey
ALTER TABLE "PortfolioImportBatch" ADD CONSTRAINT "PortfolioImportBatch_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioImportBatch" ADD CONSTRAINT "PortfolioImportBatch_portfolioAccountId_fkey" FOREIGN KEY ("portfolioAccountId") REFERENCES "PortfolioAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioImportRow" ADD CONSTRAINT "PortfolioImportRow_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "PortfolioImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
