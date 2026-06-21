CREATE TABLE "AdminLegalAcceptanceProofExport" (
    "id" TEXT NOT NULL,
    "adminUserId" TEXT,
    "targetUserId" TEXT,
    "targetProfileId" TEXT,
    "legalAcceptanceId" TEXT NOT NULL,
    "proofHash" TEXT NOT NULL,
    "exportedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminLegalAcceptanceProofExport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdminLegalAcceptanceProofExport_targetUserId_exportedAt_idx" ON "AdminLegalAcceptanceProofExport"("targetUserId", "exportedAt");
CREATE INDEX "AdminLegalAcceptanceProofExport_targetProfileId_exportedAt_idx" ON "AdminLegalAcceptanceProofExport"("targetProfileId", "exportedAt");
CREATE INDEX "AdminLegalAcceptanceProofExport_legalAcceptanceId_exportedAt_idx" ON "AdminLegalAcceptanceProofExport"("legalAcceptanceId", "exportedAt");
CREATE INDEX "AdminLegalAcceptanceProofExport_adminUserId_exportedAt_idx" ON "AdminLegalAcceptanceProofExport"("adminUserId", "exportedAt");
