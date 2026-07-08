-- Track owner-granted temporary Stripe trials separately from permanent free grants.
ALTER TYPE "AdminBillingOperationAction" ADD VALUE 'GRANT_TEMPORARY_TRIAL';
