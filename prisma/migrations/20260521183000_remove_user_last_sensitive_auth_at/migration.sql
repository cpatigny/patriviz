-- Step-up authentication readiness is now stored as a short-lived Redis key.
ALTER TABLE "User" DROP COLUMN "lastSensitiveAuthAt";
