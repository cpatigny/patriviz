-- CreateIndex
CREATE UNIQUE INDEX "LegalAcceptance_app_gate_current_key" ON "LegalAcceptance"("subjectHash", "source", "termsVersion", "privacyVersion", "termsHash", "privacyHash")
WHERE "source" = 'APP_GATE';
