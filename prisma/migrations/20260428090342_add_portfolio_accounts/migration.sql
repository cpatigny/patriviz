-- CreateEnum
CREATE TYPE "PortfolioAccountKind" AS ENUM ('PEA', 'LIFE_INSURANCE', 'BROKERAGE', 'CRYPTO');

-- CreateTable
CREATE TABLE "PortfolioAccount" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "PortfolioAccountKind" NOT NULL,
    "institution" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PortfolioAccount_profileId_kind_idx" ON "PortfolioAccount"("profileId", "kind");

-- AddForeignKey
ALTER TABLE "PortfolioAccount" ADD CONSTRAINT "PortfolioAccount_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
