ALTER TABLE "BillingSubscription" ADD COLUMN "firstPaidAt" TIMESTAMP(3);

CREATE TABLE "AnalyticsJourney" (
    "profileId" TEXT NOT NULL,
    "consentVersion" TEXT NOT NULL,
    "signupPending" BOOLEAN NOT NULL DEFAULT false,
    "signupClaimed" BOOLEAN NOT NULL DEFAULT false,
    "activationBaseline" BOOLEAN NOT NULL DEFAULT false,
    "activationClaimed" BOOLEAN NOT NULL DEFAULT false,
    "paymentBaseline" BOOLEAN NOT NULL DEFAULT false,
    "paymentClaimed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AnalyticsJourney_pkey" PRIMARY KEY ("profileId")
);
ALTER TABLE "AnalyticsJourney" ADD CONSTRAINT "AnalyticsJourney_profileId_fkey"
  FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
