-- CreateTable
CREATE TABLE "ProfileCapitalLossCarryforward" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "taxYear" INTEGER NOT NULL,
    "amount" DECIMAL(20,2) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfileCapitalLossCarryforward_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProfileCapitalLossCarryforward_profileId_taxYear_idx" ON "ProfileCapitalLossCarryforward"("profileId", "taxYear");

-- CreateIndex
CREATE UNIQUE INDEX "ProfileCapitalLossCarryforward_profileId_taxYear_key" ON "ProfileCapitalLossCarryforward"("profileId", "taxYear");

-- AddForeignKey
ALTER TABLE "ProfileCapitalLossCarryforward" ADD CONSTRAINT "ProfileCapitalLossCarryforward_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill the new yearly table from the legacy single carryforward fields.
INSERT INTO "ProfileCapitalLossCarryforward" (
    "id",
    "profileId",
    "taxYear",
    "amount",
    "notes",
    "createdAt",
    "updatedAt"
)
SELECT
    'legacy-capital-loss-' || "id" || '-' || "taxCapitalLossCarryforwardTaxYear",
    "id",
    "taxCapitalLossCarryforwardTaxYear",
    "taxCapitalLossCarryforwardAmount",
    'Import depuis les anciens paramètres de profil',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Profile"
WHERE "taxCapitalLossCarryforwardAmount" IS NOT NULL
  AND "taxCapitalLossCarryforwardAmount" > 0
  AND "taxCapitalLossCarryforwardTaxYear" IS NOT NULL
ON CONFLICT ("profileId", "taxYear") DO NOTHING;
